import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { redis } from "../client";
import { resolveAll, signGameToken, buildGameLink } from "redis/utils";
import { emailQueue } from "../queue";
import { EmailJobData, OrderJobData } from "../types";
import { getShopDetails } from "redis/api/shopify/shop.server";
import {
  createOrderAndPrize,
  appUsageRecordCreate,
  resolveUsageLineItem,
} from "redis/api";

import { log, error } from "app/utils/logger";
import db from "app/db.server";
import { sendKlaviyoEvent } from "app/api/klaviyo.server";
import { QUEUE_SUFFIX } from "redis/queue-env";
  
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
      contactEmail,
      billingName,
      subtotalPriceSet,
    } = job.data;

    log(ctx, "Processing order job", {
      shop: context.shop,
      orderID,
      attempt: job.attemptsMade + 1,
    });

    const [resolveResponse] = await resolveAll([resolveUsageLineItem(context)]);
    log(ctx, "resolveUsageLineItem result", {
      orderID,
      error: resolveResponse.error ?? null,
      hasData: !!resolveResponse.data,
    });
    if (resolveResponse.error) throw new Error(resolveResponse.error); // → BullMQ retry
    const usageLineItem = resolveResponse.data;

    if (!usageLineItem) {
      log(ctx, "Skipped: shop has no active usage-based subscription", {
        shop: context.shop,
      });
      return { skipped: true, reason: "no active usage subscription" };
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
      return { skipped: true, reason: createResult.error };
    }
    if (!createResult.data) {
      log(ctx, "No active campaign", {
        shop: context.shop,
        message: createResult.message,
      });
      return {
        skipped: true,
        reason: createResult.message ?? "No active campaign",
      };
    }

    const {
      alreadyExisted,
      usageChargeId: existingChargeId,
      remainingCredit,
    } = createResult.data;

    log(ctx, "Order and prize resolved", {
      orderID,
      alreadyExisted: alreadyExisted ?? false,
      existingChargeId: existingChargeId ?? "None",
      remainingCredit,
    });

    if (alreadyExisted && existingChargeId) {
      log(ctx, "Already fully processed", { shop: context.shop, orderID });
      return { skipped: true, reason: "already fully processed" };
    }

    if (remainingCredit < 1) {
      log(ctx, "No remaining credit, stopping before email/usage charge", {
        orderID,
        remainingCredit,
      });
      return { done: true, remainingCredit };
    }

    let emailQueued = false;

    if (!alreadyExisted && contactEmail) {
      const [shopResponse] = await resolveAll([getShopDetails(context)]);
      log(ctx, "getShopDetails result", {
        orderID,
        error: shopResponse.error ?? null,
      });

      if (!shopResponse.error) {
        // Klaviyo owns this email once connected — Resend is the
        // fallback for shops that haven't connected it.
        const klaviyoIntegration = await db.integration.findUnique({
          where: { shop_provider: { shop: context.shop, provider: "KLAVIYO" } },
        });
        const useKlaviyo = !!klaviyoIntegration;

        if (useKlaviyo) {
          await sendKlaviyoEvent(context.shop, {
            eventName: "Credits Earned",
            email: contactEmail,
            uniqueId: `${orderID}-credits-earned`,
            properties: {
              "Order ID": orderID,
              "Order Number": orderNumber,
              "Order Amount": Number(spentAmount),
              "New Balance": remainingCredit,
              "Store Name": shopResponse.data.name,
              "Customer Name": billingName ?? null,
              "Game Link": buildGameLink(context.shop, gameToken, hmac),
            },
            profileProperties: {
              "ShopXR Points Balance": remainingCredit,
            },
          });
          log(ctx, "Credits Earned sent via Klaviyo", { orderID, contactEmail });
        } else {
          await emailQueue.add("gamification-link", {
            type: "gamification-link",
            recipient: { name: billingName ?? "there", email: contactEmail },
            sender: { name: shopResponse.data.name },
            link: buildGameLink(context.shop, gameToken, hmac),
          } as EmailJobData);
          emailQueued = true;
          log(ctx, "Email job queued via Resend", { orderID, contactEmail });
        }
      } else {
        error(ctx, "getShopDetails failed, email not sent", shopResponse.error);
      }
    } else {
      log(ctx, "Skipped Credits Earned email", {
        orderID,
        alreadyExisted,
        hasContactEmail: !!contactEmail,
      });
    }

    log(ctx, "Proceeding to create usage charge", { orderID });

    const [recordCreateResponse] = await resolveAll([
      appUsageRecordCreate(
        context,
        {
          id: usageLineItem.id,
          currencyCode:
            usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
        },
        {
          shopMoney: {
            amount: subtotalPriceSet.shop_money.amount,
            currencyCode: subtotalPriceSet.shop_money.currency_code,
          },
          presentmentMoney: {
            amount: subtotalPriceSet.presentment_money.amount,
            currencyCode: subtotalPriceSet.presentment_money.currency_code,
          },
        },
        `[Order #${orderNumber}] Credit order fee - 1.9% of ${subtotalPriceSet.shop_money.amount} ${subtotalPriceSet.shop_money.currency_code}`,
      ),
    ]);

    log(ctx, "appUsageRecordCreate result", {
      orderID,
      error: recordCreateResponse.error ?? null,
      usageChargeId: recordCreateResponse.data ?? null,
    });

    if (recordCreateResponse.error) {
      throw new Error(`Usage charge failed: ${recordCreateResponse.error}`); // → BullMQ retry
    }

    try {
      await db.orderAndPrize.update({
        where: { id: BigInt(orderID) },
        data: { usageChargeId: recordCreateResponse.data },
      });
      log(ctx, "Persisted usageChargeId to db", {
        orderID,
        usageChargeId: recordCreateResponse.data,
      });
    } catch (persistErr) {
      // Charge succeeded on Shopify's side but failed to persist — do NOT
      // throw here, since a retry would attempt the charge again and
      // double-bill. This needs alerting/manual reconciliation instead.
      error(
        ctx,
        `CRITICAL: usage charge ${recordCreateResponse.data} succeeded for Order #${orderNumber} but failed to persist — retry may double-charge`,
        persistErr,
      );
    }

    log(ctx, "Order job finished", { orderID, emailQueued });

    return {
      done: true,
      emailQueued,
      usageChargeId: recordCreateResponse.data,
    };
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
