import { Worker } from "bullmq";
import { unauthenticated } from "app/shopify.server";
import prisma from "app/db.server";
import { error, log } from "app/utils/logger";
import { getOrderAndPrizeByID } from "app/api";
import { redis } from "redis/client";
import { QUEUE_SUFFIX } from "redis/queue-env";
import { createOrderAndPrizeFallback, getOrderLineItemsByID } from "redis/api";
import { OrderLineItemNode, OrderEditJobData } from "redis/types";
import {
  getScopedLineItems,
  calculateScopedSpentAmount,
  IScopedLineItemSnapshot,
} from "redis/utils/scoped-credit";
import { IOrderLineItem } from "app/definitions/types";

export function calculateNetAmount(item: OrderLineItemNode): number {
  return Number(item.discountedTotalSet?.shopMoney?.amount ?? 0);
}

// Shape getScopedLineItems/calculateScopedSpentAmount need as input.
// NOTE: item.product.collections must be selected by getOrderLineItemsByID's
// GraphQL query, and OrderLineItemNode's type must declare it — if it
// currently only types `product` as `{ id: string }`, widen it to
// `{ id: string; collections: { edges: { node: { id: string } }[] } }`.
// Paste getOrderLineItemsByID + OrderLineItemNode so I can give the exact diff.
export function toIOrderLineItem(
  item: OrderLineItemNode,
  amount: number,
): IOrderLineItem {
  return {
    lineItemID: item.id,
    productID: item.product?.id ?? "",
    variantID: item.variant?.id ?? null,
    collectionIDs: (item.product?.collections?.edges ?? []).map(
      (e) => e.node.id,
    ),
    amount,
  };
}

export const orderEditWorker = new Worker<OrderEditJobData>(
  `order-edit${QUEUE_SUFFIX}`,
  async (job) => {
    const ctx = "worker/order-edit.worker.ts";
    const {
      shop,
      orderID,
      editID,
      appID,
      addedLineItemIDs,
      removedLineItemIDs,
    } = job.data;

    log(ctx, "Processing order edit job", { shop, orderID, editID, appID });

    const { admin, session } = await unauthenticated.admin(shop);

    const orderGID = `gid://shopify/Order/${orderID}`;
    const allLineItems = await getOrderLineItemsByID(admin, orderGID);

    if (allLineItems.length === 0) {
      error(ctx, "Order not found or has no line items via GraphQL", {
        shop,
        orderID,
        editID,
      });
      return { error: "order_not_found" };
    }

    log(ctx, "All line items on order (for removal-amount lookup)", {
      shop,
      orderID,
      editID,
      items: allLineItems.map((i) => ({
        lineItemID: i.id,
        title: i.title,
        quantity: i.quantity,
        currentQuantity: i.currentQuantity,
        originalAmount: Number(i.originalTotalSet?.shopMoney?.amount ?? 0),
        discountedAmount: calculateNetAmount(i),
      })),
    });

    const addedGIDs = new Set(
      addedLineItemIDs.map((id) => `gid://shopify/LineItem/${id}`),
    );
    const removedGIDs = new Set(
      (removedLineItemIDs ?? []).map((id) => `gid://shopify/LineItem/${id}`),
    );

    const addedItems = allLineItems.filter((item) => addedGIDs.has(item.id));
    const removedItems = allLineItems.filter((item) =>
      removedGIDs.has(item.id),
    );

    if (addedItems.length === 0 && removedItems.length === 0) {
      log(
        ctx,
        "Neither added nor removed line item IDs found on order, skipping",
        {
          shop,
          orderID,
          editID,
          addedLineItemIDs,
          removedLineItemIDs,
        },
      );
      return { skipped: true };
    }

    // Trust any added item by default, excluding fully free (100% off) ones.
    const creditableAdded = addedItems.filter((item) => calculateNetAmount(item) > 0);

    // NOTE: for a removed item, Shopify still returns it in this query but
    // its discountedTotalSet likely reflects its post-removal (zeroed) state
    // since currentQuantity drops to 0. Using originalTotalSet here instead,
    // on the assumption it holds the pre-removal value — NOT YET CONFIRMED,
    // needs checking against a real test's logged output before trusting this.
    const removedAmountFor = (item: OrderLineItemNode) =>
      Number(item.originalTotalSet?.shopMoney?.amount ?? 0);

    const orderAndPrizeResponse = await getOrderAndPrizeByID(
      shop,
      Number(orderID),
    );
    const orderAndPrizeResult = await orderAndPrizeResponse.json();

    if (orderAndPrizeResult.error) {
      if (orderAndPrizeResponse.status === 404) {
        log(
          ctx,
          "No existing OrderAndPrize record — order may not have qualified for credit at creation. Attempting fallback creation from the order's current (post-edit) state.",
          { shop, orderID, editID },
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
      remainingCredit,
      scopedLineItems: existingScopedLineItems,
    } = orderAndPrizeResult.data;

    let netAddedAmount: number;
    let updatedScopedLineItems: IScopedLineItemSnapshot[] | undefined;

    if (campaign.scopeType === "ALL") {
      const addedTotal = creditableAdded.reduce(
        (sum, i) => sum + calculateNetAmount(i),
        0,
      );
      const removedTotal = removedItems.reduce(
        (sum, i) => sum + removedAmountFor(i),
        0,
      );
      netAddedAmount = addedTotal - removedTotal;

      log(ctx, "ALL scope — using unfiltered net amount", {
        shop,
        orderID,
        editID,
        addedTotal,
        removedTotal,
        netAddedAmount,
        addedItems: creditableAdded.map((i) => ({
          lineItemID: i.id,
          amount: calculateNetAmount(i),
        })),
        removedItems: removedItems.map((i) => ({
          lineItemID: i.id,
          amount: removedAmountFor(i),
        })),
      });
    } else {
      // SPECIFIC scope — only count added/removed items that fall inside
      // the campaign's scoped collections/products.
      const addedForMatching = creditableAdded.map((i) =>
        toIOrderLineItem(i, calculateNetAmount(i)),
      );
      const removedForMatching = removedItems.map((i) =>
        toIOrderLineItem(i, removedAmountFor(i)),
      );

      const addedScopedAmount = calculateScopedSpentAmount(
        addedForMatching,
        campaign.scopeType,
        campaign.scopedResources,
      );
      const removedScopedAmount = calculateScopedSpentAmount(
        removedForMatching,
        campaign.scopeType,
        campaign.scopedResources,
      );
      netAddedAmount = addedScopedAmount - removedScopedAmount;

      // For the snapshot column we only need lineItemID/productID/amount,
      // which is exactly what getScopedLineItems returns.
      const scopedAdded = getScopedLineItems(
        addedForMatching,
        campaign.scopeType,
        campaign.scopedResources,
      );
      const scopedRemoved = getScopedLineItems(
        removedForMatching,
        campaign.scopeType,
        campaign.scopedResources,
      );

      log(ctx, "SPECIFIC scope — filtered added/removed items", {
        shop,
        orderID,
        editID,
        scopedAdded,
        scopedRemoved,
        addedScopedAmount,
        removedScopedAmount,
        netAddedAmount,
      });

      // Update the scopedLineItems snapshot: drop removed scoped items,
      // append newly added scoped items.
      const removedScopedIDs = new Set(
        scopedRemoved.map((i) => i.lineItemID),
      );
      const existing: IScopedLineItemSnapshot[] =
        (existingScopedLineItems as unknown as IScopedLineItemSnapshot[]) ??
        [];
      updatedScopedLineItems = [
        ...existing.filter((i) => !removedScopedIDs.has(i.lineItemID)),
        ...scopedAdded,
      ];
    }

    if (netAddedAmount === 0) {
      log(
        ctx,
        "Net amount is zero (pure swap/replace, or no scoped items involved), skipping",
        { shop, orderID, editID },
      );
      return { skipped: true, reason: "zero_net_change" };
    }

    // netAddedAmount can be negative (a downgrade/discount-only edit) — that
    // should REDUCE credit, same direction a refund would, not just skip.
    const creditDelta =
      netAddedAmount >= 0
        ? Math.floor(netAddedAmount / campaign.creditPerAmount)
        : -Math.floor(Math.abs(netAddedAmount) / campaign.creditPerAmount);

    if (creditDelta === 0) {
      log(ctx, "Net change too small to move credit by even 1", {
        shop,
        orderID,
        editID,
        netAddedAmount,
        creditPerAmount: campaign.creditPerAmount,
      });
      return { skipped: true, reason: "below_credit_threshold" };
    }

    const updatedOriginalCredit = Math.max(originalCredit + creditDelta, 0);
    const updatedRemainingCredit = Math.max(
      updatedOriginalCredit - creditUsage,
      0,
    );

    log(ctx, "Recomputed credit after order edit", {
      shop,
      orderID,
      editID,
      netAddedAmount,
      creditDelta,
      previousOriginalCredit: originalCredit,
      updatedOriginalCredit,
      previousRemainingCredit: remainingCredit,
      updatedRemainingCredit,
    });

    await prisma.orderAndPrize.update({
      where: { id: orderAndPrizeID },
      data: {
        originalCredit: updatedOriginalCredit,
        remainingCredit: updatedRemainingCredit,
        ...(updatedScopedLineItems !== undefined
          ? { scopedLineItems: updatedScopedLineItems as any }
          : {}),
      },
    });

    log(ctx, "Order credit updated after order edit", {
      shop,
      orderID,
      editID,
      updatedRemainingCredit,
    });

    return { updatedOriginalCredit, updatedRemainingCredit };
  },
  { connection: redis, concurrency: 5 },
);