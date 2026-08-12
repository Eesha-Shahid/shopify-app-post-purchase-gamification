// redis/worker/order.worker.ts
import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { redis } from "../client";
import { unauthenticated } from "app/shopify.server";
import {
  getShopDetails,
  createOrderAndPrize,
  appUsageRecordCreate,
  resolveUsageLineItem,
} from "app/api";
import { resolveAll, signGameToken, buildGameLink } from "app/utils";
import { emailQueue } from "../queue";
import { log, error } from "app/utils/logger";
import db from "app/db.server";
import { EmailJobData } from "../types";

type OrderJobData = {
  shop: string;
  orderID: string;
  orderNumber: number;
  customerID: string;
  spentAmount: string;
  gameToken: string;
  contactEmail?: string;
  billingName?: string;
  totalPriceSet: {
    shop_money: { amount: string; currency_code: string };
    presentment_money: { amount: string; currency_code: string };
  };
};

const worker = new Worker<OrderJobData>(
  "orders",
  async (job: Job<OrderJobData>) => {
    const ctx = "worker/order.worker.ts";
    const {
      shop,
      orderID,
      orderNumber,
      customerID,
      spentAmount,
      gameToken,
      contactEmail,
      billingName,
      totalPriceSet,
    } = job.data;

    log(ctx, "Processing order job", {
      shop,
      orderID,
      attempt: job.attemptsMade + 1,
    });

    // No request-scoped `admin` client here — this is a background job, so
    // we need an offline-session admin client for the shop instead.
    const { admin } = await unauthenticated.admin(shop);

    const [resolveResponse] = await resolveAll([resolveUsageLineItem(admin)]);
    if (resolveResponse.error) throw new Error(resolveResponse.error); // → BullMQ retry
    const usageLineItem = resolveResponse.data;

    if (!usageLineItem) {
      log(ctx, "Skipped: shop has no active usage-based subscription", {
        shop,
      });
      return { skipped: true, reason: "no active usage subscription" };
    }

    const hmac = signGameToken(gameToken);

    const createResponse = await createOrderAndPrize(shop, {
      id: Number(orderID),
      orderNumber,
      customerID: Number(customerID),
      spentAmount: Number(spentAmount),
      gameToken,
      hmac,
    });
    const createResult = await createResponse.json();

    if (createResult.error && createResponse.status !== 422) {
      throw new Error(createResult.error);
    }
    if (createResult.error && createResponse.status === 422) {
      log(ctx, "422 insufficient credit", { error: createResult.error });
      return { skipped: true, reason: createResult.error };
    }
    if (!createResult.data) {
      log(ctx, "No active campaign", { shop, message: createResult.message });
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

    if (alreadyExisted && existingChargeId) {
      log(ctx, "Already fully processed", { shop, orderID });
      return { skipped: true, reason: "already fully processed" };
    }

    if (remainingCredit < 1) {
      return { done: true, remainingCredit };
    }

    let emailQueued = false;
    if (!alreadyExisted && contactEmail) {
      const [shopResponse] = await resolveAll([getShopDetails(admin)]);
      if (!shopResponse.error) {
        await emailQueue.add("gamification-link", {
          type: "gamification-link",
          recipient: { name: billingName ?? "there", email: contactEmail },
          sender: { name: shopResponse.data.name },
          link: buildGameLink(shop, gameToken, hmac),
        } as EmailJobData);
        emailQueued = true;
      } else {
        error(ctx, "getShopDetails failed, email not sent", shopResponse.error);
      }
    }

    const [recordCreateResponse] = await resolveAll([
      appUsageRecordCreate(
        admin,
        {
          id: usageLineItem.id,
          currencyCode:
            usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
        },
        {
          shopMoney: {
            amount: totalPriceSet.shop_money.amount,
            currencyCode: totalPriceSet.shop_money.currency_code,
          },
          presentmentMoney: {
            amount: totalPriceSet.presentment_money.amount,
            currencyCode: totalPriceSet.presentment_money.currency_code,
          },
        },
        `[Order #${orderNumber}] Credit order fee - 1.9% of ${totalPriceSet.shop_money.amount} ${totalPriceSet.shop_money.currency_code}`,
      ),
    ]);

    if (recordCreateResponse.error) {
      throw new Error(`Usage charge failed: ${recordCreateResponse.error}`); // → BullMQ retry
    }

    try {
      await db.orderAndPrize.update({
        where: { id: BigInt(orderID) },
        data: { usageChargeId: recordCreateResponse.data },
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
  error("ORDER", "failed", {
    jobId: job?.id,
    shop: job?.data?.shop,
    orderID: job?.data?.orderID,
    attemptsMade: job?.attemptsMade,
    error: err.message,
  });
});

export default worker;
