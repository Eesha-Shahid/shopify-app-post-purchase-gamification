import { Worker } from "bullmq";
import { unauthenticated } from "app/shopify.server";
import prisma from "app/db.server";
import { error, log } from "app/utils/logger";
import { getOrderAndPrizeByID } from "app/api";
import { getUsageRecordAmounts } from "redis/api/shopify/billing.server";
import { redis } from "redis/client";
import { QUEUE_SUFFIX } from "redis/queue-env";
import { createOrderAndPrizeFallback, getOrderLineItemsByID } from "redis/api";
import {
  OrderEditJobData,
  OrderLineItemNode,
  PendingEditAddition,
} from "redis/types";
import { getSnapshotMaxCredit, IScopedLineItemSnapshot } from "redis/utils/scoped-credit";
import { settlePendingAdditionsForEdit } from "redis/utils/settle-edit-addition";
import { Prisma } from "@prisma/client";
import { resolveAll } from "app/utils";
import { netLineTotal } from "redis/utils/order-line-items";

function deltaAmount(
  item: OrderLineItemNode,
  delta: number,
  totalSet: "original" | "discounted",
  moneyField: "shopMoney" | "presentmentMoney" = "shopMoney",
): number {
  if (item.quantity <= 0) return 0;
  const total =
    totalSet === "original"
      ? Number(item.originalTotalSet?.[moneyField]?.amount ?? 0)
      : netLineTotal(item, moneyField);
  const unitPrice = total / item.quantity;
  return unitPrice * delta;
}

export const orderEditWorker = new Worker<OrderEditJobData>(
  `order-edit${QUEUE_SUFFIX}`,
  async (job) => {
    const ctx = "worker/order-edit.worker.ts";
    const { shop, orderID, editID, appID, addedLineItems, removedLineItems, webhookId } =
      job.data;

    log(ctx, "Processing order edit job", { shop, orderID, editID, appID, webhookId });

    const { admin, session } = await unauthenticated.admin(shop);

    const orderGID = `gid://shopify/Order/${orderID}`;
    const { lineItems: allLineItems, totalOutstanding } =
      await getOrderLineItemsByID(admin, orderGID);

    if (allLineItems.length === 0) {
      error(ctx, "Order not found or has no line items via GraphQL", {
        shop,
        orderID,
        editID,
      });
      return { error: "order_not_found" };
    }

    const addedDeltaByGID = new Map(
      addedLineItems.map((a) => [`gid://shopify/LineItem/${a.id}`, a.delta]),
    );
    const removedDeltaByGID = new Map(
      (removedLineItems ?? []).map((r) => [
        `gid://shopify/LineItem/${r.id}`,
        r.delta,
      ]),
    );

    const addedItems = allLineItems.filter((item) =>
      addedDeltaByGID.has(item.id),
    );
    const removedItems = allLineItems.filter((item) =>
      removedDeltaByGID.has(item.id),
    );

    if (addedItems.length === 0 && removedItems.length === 0) {
      log(ctx, "Neither added nor removed line item IDs found, skipping", {
        shop,
        orderID,
        editID,
        addedLineItems,
        removedLineItems,
      });
      return { skipped: true, reason: "items_not_found" };
    }

    const creditableAdded = addedItems.filter(
      (item) =>
        deltaAmount(item, addedDeltaByGID.get(item.id)!, "discounted") > 0,
    );

    const orderAndPrizeResponse = await getOrderAndPrizeByID(
      shop,
      Number(orderID),
    );
    const orderAndPrizeResult = await orderAndPrizeResponse.json();

    if (orderAndPrizeResult.error) {
      if (orderAndPrizeResponse.status === 404) {
        log(
          ctx,
          "No existing OrderAndPrize record — attempting fallback creation",
          {
            shop,
            orderID,
            editID,
          },
        );
        return await createOrderAndPrizeFallback({
          shop,
          orderID,
          editID,
          admin,
          accessToken: session.accessToken!,
          orderGID,
          allLineItems,
        });
      } else {
        error(ctx, orderAndPrizeResult.error);
        throw new Error(orderAndPrizeResult.error);
      }
    }

    if (!orderAndPrizeResult.data) {
      error(ctx, "OrderAndPrize response missing data", { shop, orderID });
      return { error: "no_order_and_prize_record" };
    }

    const {
      id: orderAndPrizeID,
      campaign,
      originalCredit,
      creditUsage,
      creditBasisAmount,
      campaignSnapshot
    } = orderAndPrizeResult.data;

    await prisma.orderAndPrize.update({
      where: { id: orderAndPrizeID },
      data: { pendingEditId: editID },
    });

    const existingEditCharges: Array<{
      editID: string;
      shopifyChargeId: string;
      amountUSD?: number;
    }> = Array.isArray(orderAndPrizeResult.data.editUsageCharges)
      ? orderAndPrizeResult.data.editUsageCharges
      : [];

    const existingScopedLineItems: IScopedLineItemSnapshot[] = Array.isArray(
      orderAndPrizeResult.data.scopedLineItems,
    )
      ? orderAndPrizeResult.data.scopedLineItems
      : [];

    const existingPendingAdditions: PendingEditAddition[] = Array.isArray(
      orderAndPrizeResult.data.pendingEditAdditions,
    )
      ? orderAndPrizeResult.data.pendingEditAdditions
      : [];

    const alreadyChargedForThisEdit = existingEditCharges.some(
      (c) => c.editID === editID,
    );
    const alreadyPendingForThisEdit = existingPendingAdditions.some(
      (p) => p.editID === editID,
    );

    let updatedEditCharges = existingEditCharges;
    let updatedScopedLineItems = existingScopedLineItems;
    let updatedCreditBasisAmount: number | null = creditBasisAmount ?? null;
    let updatedOriginalCredit = originalCredit;
    let updatedRemainingCredit = Math.max(originalCredit - creditUsage, 0);
    let updatedPendingEditAdditions = existingPendingAdditions;

    if (removedItems.length > 0) {
      // A removal can take back only SOME of the quantity an earlier unpaid
      // edit added (e.g. add 2 units, later remove 1 before payment) — drop
      // only the removed portion of the pending amount, not the whole
      // entry, or the retained quantity never gets its usage charge or
      // game credit once the order is paid. removedDeltaByGID's delta is
      // negative (Shopify's own convention), so deltaAmount() already
      // returns the dollar amount to subtract.
      const removedAmountByGID = new Map(
        removedItems.map((item) => [
          item.id,
          {
            shop: deltaAmount(
              item,
              removedDeltaByGID.get(item.id)!,
              "discounted",
            ),
            presentment: deltaAmount(
              item,
              removedDeltaByGID.get(item.id)!,
              "discounted",
              "presentmentMoney",
            ),
          },
        ]),
      );

      let droppedCount = 0;
      const nextPendingAdditions: PendingEditAddition[] = [];
      for (const addition of updatedPendingEditAdditions) {
        const removedAmount = removedAmountByGID.get(addition.lineItemID);
        if (!removedAmount) {
          nextPendingAdditions.push(addition);
          continue;
        }
        const remainingShop = addition.amountShop + removedAmount.shop;
        const remainingPresentment =
          addition.amountPresentment + removedAmount.presentment;
        if (remainingShop <= 0) {
          droppedCount++;
          // Fully consumed — carry any excess removal to the next pending
          // entry for this line item (multiple unpaid edits can each add
          // to the same line item).
          removedAmountByGID.set(addition.lineItemID, {
            shop: remainingShop,
            presentment: remainingPresentment,
          });
          continue;
        }
        nextPendingAdditions.push({
          ...addition,
          amountShop: remainingShop,
          amountPresentment: remainingPresentment,
        });
        removedAmountByGID.delete(addition.lineItemID);
      }
      updatedPendingEditAdditions = nextPendingAdditions;
      log(
        ctx,
        "Processed removals (reduced pending additions by removed amount)",
        {
          shop,
          orderID,
          editID,
          removedCount: removedItems.length,
          droppedPendingAdditions: droppedCount,
        },
      );
    }

    if (
      creditableAdded.length > 0 &&
      !alreadyChargedForThisEdit &&
      !alreadyPendingForThisEdit
    ) {
      const isPaidNow = totalOutstanding <= 0;

      const newEntries: PendingEditAddition[] = creditableAdded.map((item) => ({
        editID,
        lineItemID: item.id,
        productID: item.product?.id ?? "",
        variantID: item.variant?.id ?? null,
        collectionIDs: (item.product?.collections?.edges ?? []).map(
          (e) => e.node.id,
        ),
        amountShop: deltaAmount(
          item,
          addedDeltaByGID.get(item.id)!,
          "discounted",
        ),
        amountPresentment: deltaAmount(
          item,
          addedDeltaByGID.get(item.id)!,
          "discounted",
          "presentmentMoney",
        ),
        shopCurrencyCode:
          item.discountedTotalSet?.shopMoney?.currencyCode ?? "USD",
        presentmentCurrencyCode:
          item.discountedTotalSet?.presentmentMoney?.currencyCode ?? "USD",
        addedAt: new Date().toISOString(),
      }));

      if (!isPaidNow) {
        updatedPendingEditAdditions = [
          ...updatedPendingEditAdditions,
          ...newEntries,
        ];
        log(
          ctx,
          "Addition has an outstanding balance — deferring charge/credit until paid",
          {
            shop,
            orderID,
            editID,
            totalOutstanding,
            itemCount: newEntries.length,
          },
        );
      } else {
        const settled = await settlePendingAdditionsForEdit({
          shop,
          accessToken: session.accessToken!,
          orderID,
          orderAndPrizeID,
          editID,
          additions: newEntries,
          campaign,
          existingScopedLineItems: updatedScopedLineItems,
          existingCreditBasisAmount: updatedCreditBasisAmount,
          existingEditCharges: updatedEditCharges,
          originalCredit: updatedOriginalCredit,
          creditUsage,
          maxCredit: getSnapshotMaxCredit(campaignSnapshot),
          remainingPendingAdditions: updatedPendingEditAdditions,
        });
        updatedEditCharges = settled.updatedEditCharges;
        updatedScopedLineItems = settled.updatedScopedLineItems;
        updatedCreditBasisAmount = settled.updatedCreditBasisAmount;
        updatedOriginalCredit = settled.updatedOriginalCredit;
        updatedRemainingCredit = settled.updatedRemainingCredit;
      }
    } else if (alreadyChargedForThisEdit || alreadyPendingForThisEdit) {
      log(ctx, "Already charged/pending for this edit, skipping", {
        shop,
        orderID,
        editID,
      });
    }

    await prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ creditUsage: number }[]>`
        SELECT "creditUsage" FROM "OrderAndPrize" WHERE id = ${orderAndPrizeID} FOR UPDATE
      `;
      const freshRemainingCredit = Math.max(
        updatedOriginalCredit - locked.creditUsage,
        0,
      );
      await tx.orderAndPrize.update({
        where: { id: orderAndPrizeID },
        data: {
          originalCredit: updatedOriginalCredit,
          remainingCredit: freshRemainingCredit,
          creditBasisAmount: updatedCreditBasisAmount,
          editUsageCharges:
            updatedEditCharges as unknown as Prisma.InputJsonValue,
          scopedLineItems:
            updatedScopedLineItems as unknown as Prisma.InputJsonValue,
          pendingEditAdditions:
            updatedPendingEditAdditions as unknown as Prisma.InputJsonValue,
          pendingEditId: null,
        },
      });
    });

    log(ctx, "Order edit processed", {
      shop,
      orderID,
      editID,
      updatedRemainingCredit,
    });

    // Total usage fee charged to date for this order — legacy Billing API
    // charges don't store their USD amount locally (only App Pricing's
    // reportUsageEvent does), so those are looked up live from Shopify;
    // App Pricing charges already carry their amount locally. Same split
    // the admin orders-and-prizes table already relies on.
    const legacyChargeIDs: string[] = [];
    let locallyTrackedTotal = 0;

    if (orderAndPrizeResult.data.usageChargeId) {
      if (orderAndPrizeResult.data.usageChargeAmountUSD != null) {
        locallyTrackedTotal += orderAndPrizeResult.data.usageChargeAmountUSD;
      } else {
        legacyChargeIDs.push(orderAndPrizeResult.data.usageChargeId);
      }
    }
    for (const c of updatedEditCharges) {
      if (c.amountUSD != null) {
        locallyTrackedTotal += c.amountUSD;
      } else if (c.shopifyChargeId) {
        legacyChargeIDs.push(c.shopifyChargeId);
      }
    }

    const [amountsResponse] = await resolveAll([
      getUsageRecordAmounts(
        { shop, accessToken: session.accessToken! },
        legacyChargeIDs,
      ),
    ]);
    if (amountsResponse.error) {
      error(
        ctx,
        "Failed to fetch legacy usage record amounts for total-charged log, total may be understated",
        {
          shop,
          orderID,
          error: amountsResponse.error,
        },
      );
    }
    const legacyTotal = amountsResponse.error
      ? 0
      : Object.values(amountsResponse.data as Record<string, number>).reduce(
          (sum, amt) => sum + amt,
          0,
        );

    log(ctx, "Total usage fee charged to date for this order", {
      shop,
      orderID,
      locallyTrackedTotal,
      legacyTotal,
      totalChargedUSD: locallyTrackedTotal + legacyTotal,
    });

    return { updatedOriginalCredit, updatedRemainingCredit };
  },
  { connection: redis, concurrency: 5 },
);
