import { Worker } from "bullmq";
import { unauthenticated } from "app/shopify.server";
import prisma from "app/db.server";
import { log, error } from "app/utils/logger";
import { getOrderAndPrizeByID } from "app/api";
import { getUsageRecordAmounts } from "redis/api/shopify/billing.server";
import { redis } from "redis/client";
import { QUEUE_SUFFIX } from "redis/queue-env";
import { getOrderLineItemsByID } from "redis/api";
import { OrderPaidJobData, PendingEditAddition } from "redis/types";
import { getSnapshotMaxCredit, IScopedLineItemSnapshot } from "redis/utils/scoped-credit";
import { settlePendingAdditionsForEdit } from "redis/utils/settle-edit-addition";
import { Prisma } from "@prisma/client";
import { resolveAll } from "app/utils";

export const orderPaidWorker = new Worker<OrderPaidJobData>(
  `order-paid${QUEUE_SUFFIX}`,
  async (job) => {
    const ctx = "worker/order-paid.worker.ts";
    const { shop, orderID, webhookId } = job.data;

    log(ctx, "Processing order-paid job", { shop, orderID, webhookId });

    const orderAndPrizeResponse = await getOrderAndPrizeByID(
      shop,
      Number(orderID),
    );
    const orderAndPrizeResult = await orderAndPrizeResponse.json();

    if (orderAndPrizeResult.error || !orderAndPrizeResult.data) {
      log(ctx, "No OrderAndPrize record for this order, nothing to settle", {
        shop,
        orderID,
      });
      // Anything but a 404 is a failed lookup, not a missing record.
      return {
        skipped: true,
        reason:
          orderAndPrizeResponse.status === 404
            ? "no_order_record"
            : "order_lookup_failed",
      };
    }

    const {
      id: orderAndPrizeID,
      campaign,
      originalCredit,
      creditUsage,
      creditBasisAmount,
      campaignSnapshot
    } = orderAndPrizeResult.data;

    const pendingAdditions: PendingEditAddition[] = Array.isArray(
      orderAndPrizeResult.data.pendingEditAdditions,
    )
      ? orderAndPrizeResult.data.pendingEditAdditions
      : [];

    if (pendingAdditions.length === 0) {
      log(ctx, "No pending additions for this order, nothing to settle", {
        shop,
        orderID,
      });
      return { skipped: true, reason: "no_pending_additions" };
    }

    const { admin, session } = await unauthenticated.admin(shop);
    const orderGID = `gid://shopify/Order/${orderID}`;
    const { totalOutstanding } = await getOrderLineItemsByID(admin, orderGID);

    if (totalOutstanding > 0) {
      log(ctx, "Order still has an outstanding balance, skipping settlement", {
        shop,
        orderID,
        totalOutstanding,
      });
      return { skipped: true, reason: "still_outstanding" };
    }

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

    const editIDs = [...new Set(pendingAdditions.map((p) => p.editID))];

    let updatedEditCharges = existingEditCharges;
    let updatedScopedLineItems = existingScopedLineItems;
    let updatedCreditBasisAmount: number | null = creditBasisAmount ?? null;
    let updatedOriginalCredit = originalCredit;
    let updatedRemainingCredit = Math.max(originalCredit - creditUsage, 0);
    let remaining = pendingAdditions;

    for (const editID of editIDs) {
      const thisEditsAdditions = remaining.filter((p) => p.editID === editID);
      remaining = remaining.filter((p) => p.editID !== editID);

      const settled = await settlePendingAdditionsForEdit({
        shop,
        accessToken: session.accessToken!,
        orderID,
        orderAndPrizeID,
        editID,
        additions: thisEditsAdditions,
        campaign,
        existingScopedLineItems: updatedScopedLineItems,
        existingCreditBasisAmount: updatedCreditBasisAmount,
        existingEditCharges: updatedEditCharges,
        originalCredit: updatedOriginalCredit,
        creditUsage,
        maxCredit: getSnapshotMaxCredit(campaignSnapshot),
        remainingPendingAdditions: remaining,
      });
      updatedEditCharges = settled.updatedEditCharges;
      updatedScopedLineItems = settled.updatedScopedLineItems;
      updatedCreditBasisAmount = settled.updatedCreditBasisAmount;
      updatedOriginalCredit = settled.updatedOriginalCredit;
      updatedRemainingCredit = settled.updatedRemainingCredit;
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
          pendingEditAdditions: [] as unknown as Prisma.InputJsonValue,
        },
      });
    });

    log(ctx, "Order-paid settlement complete", {
      shop,
      orderID,
      updatedRemainingCredit,
      settledEditCount: editIDs.length,
    });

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

orderPaidWorker.on("failed", (job, err) => {
  error("ORDER-PAID", `failed: ${err?.message}`, {
    jobId: job?.id,
    shop: job?.data?.shop,
    orderID: job?.data?.orderID,
  });
});
