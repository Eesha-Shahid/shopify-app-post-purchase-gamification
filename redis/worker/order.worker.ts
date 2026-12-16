import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { redis } from "../client";
import { resolveAll, signGameToken } from "redis/utils";
import { OrderJobData } from "../types";
import { createOrderAndPrize, resolveUsageLineItem } from "redis/api";
import { noOrderAndPrizeReason } from "redis/api/shopify/order-and-prize.server";

import { log, error } from "app/utils/logger";
import { QUEUE_SUFFIX } from "redis/queue-env";
import { finalizeOrderCreditGrant } from "redis/utils/finalize-order-credit";
import { checkActiveSubscription } from "redis/api/shopify/billing.server";

const worker = new Worker<OrderJobData>(
  `orders${QUEUE_SUFFIX}`,
  async (job: Job<OrderJobData>) => {
    const ctx = "worker/order.worker.ts";
    const {
      context,
      orderID,
      orderNumber,
      customerID,
      spentAmount,
      lineItems,
      refundedLineItems,
      gameToken,
      hasCheckoutToken = !!gameToken,
      contactEmail,
      billingName,
      subtotalPriceSet,
      sourceName,
      hasGiftCardPayment,
      webhookId,
    } = job.data;

    log(ctx, "Processing order job", {
      shop: context.shop,
      orderID,
      attempt: job.attemptsMade + 1,
      webhookId,
    });

    const [resolveResponse] = await resolveAll([resolveUsageLineItem(context)]);
    log(ctx, "resolveUsageLineItem result", {
      orderID,
      error: resolveResponse.error ?? null,
      hasData: !!resolveResponse.data,
    });
    if (resolveResponse.error) throw new Error(resolveResponse.error);
    const hasLegacyUsageSubscription = !!resolveResponse.data;

    // A shop can be on either billing system right now — legacy Billing API
    // or Shopify App Pricing — until per-shop CLI migration finishes.
    // Gate on whichever one applies, don't assume everyone's still legacy.
    const hasActiveSubscription =
      hasLegacyUsageSubscription ||
      (await checkActiveSubscription(context.shop, context.accessToken!));

    if (!hasActiveSubscription) {
      log(
        ctx,
        "Skipped: shop has no active usage-based subscription (legacy or App Pricing)",
        {
          shop: context.shop,
        },
      );
      return { skipped: true, reason: "no_active_subscription" };
    }

    const hmac = signGameToken(gameToken);
    log(ctx, "Generated hmac for gameToken", { orderID, hmacPresent: !!hmac });

    const createResponse = await createOrderAndPrize(context.shop, {
      id: Number(orderID),
      orderNumber,
      customerID: Number(customerID),
      spentAmount: Number(spentAmount),
      lineItems,
      refundedLineItems,
      gameToken,
      hmac,
      sourceName,
      hasCheckoutToken,
      hasGiftCardPayment,
    });
    const createResult = await createResponse.json();
    log(ctx, "createOrderAndPrize response", {
      orderID,
      status: createResponse.status,
      result: createResult,
    });

    if (createResult.error && createResponse.status !== 422) {
      throw new Error(createResult.error);
    }
    if (createResult.error && createResponse.status === 422) {
      log(ctx, "422 insufficient credit", { error: createResult.error });
      return { skipped: true, reason: "not_enough_credit" };
    }
    if (!createResult.data) {
      log(ctx, "No active campaign", {
        shop: context.shop,
        message: createResult.message,
      });
      return {
        skipped: true,
        reason: noOrderAndPrizeReason(createResult.message),
      };
    }

    const {
      alreadyExisted,
      usageChargeId: existingChargeId,
      remainingCredit,
      scopedSpentAmount,
    } = createResult.data;

    log(ctx, "Order and prize resolved", {
      orderID,
      alreadyExisted: alreadyExisted ?? false,
      existingChargeId: existingChargeId ?? "None",
      remainingCredit,
    });

    if (alreadyExisted && existingChargeId) {
      log(ctx, "Already fully processed", { shop: context.shop, orderID });
      return { skipped: true, reason: "already_processed" };
    }

    if (remainingCredit < 1) {
      log(ctx, "No remaining credit, stopping before email/usage charge", {
        orderID,
        remainingCredit,
      });
      return { done: true, remainingCredit };
    }

    const fullShopAmount = Number(subtotalPriceSet.shop_money.amount);
    const fullPresentmentAmount = Number(
      subtotalPriceSet.presentment_money.amount,
    );
    // Charge 1.9% of the SCOPED amount only, not the order's full
    // subtotal — presentment money isn't broken out per line item at
    // order-creation time, so apply the ratio the order's own subtotal
    // implies.
    const chargeableShopAmount = scopedSpentAmount ?? fullShopAmount;
    const chargeablePresentmentAmount =
      fullShopAmount > 0
        ? fullPresentmentAmount * (chargeableShopAmount / fullShopAmount)
        : chargeableShopAmount;

    const { emailQueued, usageChargeId } = await finalizeOrderCreditGrant({
      context,
      orderID,
      orderNumber,
      spentAmount: Number(spentAmount),
      contactEmail,
      billingName,
      gameToken,
      hmac,
      subtotalShopMoney: {
        amount: chargeableShopAmount.toFixed(2),
        currencyCode: subtotalPriceSet.shop_money.currency_code,
      },
      subtotalPresentmentMoney: {
        amount: chargeablePresentmentAmount.toFixed(2),
        currencyCode: subtotalPriceSet.presentment_money.currency_code,
      },
      alreadyExisted,
      remainingCredit,
    });

    log(ctx, "Order job finished", { orderID, emailQueued });

    return { done: true, emailQueued, usageChargeId };
  },
  { connection: redis, concurrency: 5 },
);

worker.on("completed", (job) => {
  log("ORDER", "completed", { jobId: job.id, result: job.returnvalue });
});

worker.on("failed", (job, err) => {
  error("ORDER", `failed: ${err?.message}`, {
    jobId: job?.id,
    shop: job?.data?.context.shop,
    orderID: job?.data?.orderID,
    attemptsMade: job?.attemptsMade,
  });
});

worker.on("stalled", (jobId) => {
  error("ORDER", `job stalled: ${jobId}`);
});

worker.on("error", (err) => {
  error("ORDER", `worker error: ${err?.message}`, err);
});

export default worker;
