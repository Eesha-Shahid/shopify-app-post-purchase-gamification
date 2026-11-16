import { resolveAll, buildGameLink } from "redis/utils";
import { emailQueue } from "redis/queue";
import { EmailJobData } from "redis/types";
import { getShopDetails } from "redis/api/shopify/shop.server";
import { appUsageRecordCreate, resolveUsageLineItem } from "redis/api";
import { log, error } from "app/utils/logger";
import db from "app/db.server";
import { ShopContext } from "app/definitions/types";
import { isWithinTrial } from "app/utils/trial.server";

interface FinalizeOrderCreditParams {
  context: ShopContext;
  orderID: string;
  orderNumber: number;
  contactEmail?: string;
  billingName?: string;
  gameToken: string;
  hmac: string;
  subtotalShopMoney: { amount: string; currencyCode: string };
  subtotalPresentmentMoney: { amount: string; currencyCode: string };
  alreadyExisted: boolean;
  remainingCredit: number;
}

/**
 * Everything that happens AFTER an OrderAndPrize row gets credit for the
 * first time: queueing the claim-link email and billing the merchant's
 * usage-based subscription for this credit grant (1.9% of subtotal).
 *
 * Shared between order.worker.ts (normal order-creation path) and
 * order-edit.worker.ts (fallback path — an order that earned 0 credit at
 * creation, but now qualifies after an upsell addition).
 */
export async function finalizeOrderCreditGrant(
  params: FinalizeOrderCreditParams,
): Promise<{ emailQueued: boolean; usageChargeId?: string }> {
  const ctx = "utils/finalize-order-credit.ts";
  const {
    context,
    orderID,
    orderNumber,
    contactEmail,
    billingName,
    gameToken,
    hmac,
    subtotalShopMoney,
    subtotalPresentmentMoney,
    alreadyExisted,
    remainingCredit,
  } = params;

  if (remainingCredit < 1) {
    log(ctx, "No remaining credit, stopping before email/usage charge", {
      orderID,
      remainingCredit,
    });
    return { emailQueued: false };
  }

  let emailQueued = false;
  if (!alreadyExisted && contactEmail) {
    const [shopResponse] = await resolveAll([getShopDetails(context)]);
    log(ctx, "getShopDetails result", {
      orderID,
      error: shopResponse.error ?? null,
    });
    if (!shopResponse.error) {
      await emailQueue.add("gamification-link", {
        type: "gamification-link",
        recipient: { name: billingName ?? "there", email: contactEmail },
        sender: { name: shopResponse.data.name },
        link: buildGameLink(context.shop, gameToken, hmac),
      } as EmailJobData);
      emailQueued = true;
      log(ctx, "Email job queued", { orderID, contactEmail });
    } else {
      error(ctx, "getShopDetails failed, email not sent", shopResponse.error);
    }
  } else {
    log(ctx, "Skipped email queue", {
      orderID,
      alreadyExisted,
      hasContactEmail: !!contactEmail,
    });
  }

  log(ctx, "Proceeding to create usage charge", { orderID });

  const shopRecord = await db.shop.findUnique({
    where: { domain: context.shop },
    select: { trialEndsAt: true },
  });

  if (isWithinTrial(shopRecord?.trialEndsAt ?? null)) {
    log(ctx, "Shop is within free trial window, skipping usage charge", {
      orderID,
      trialEndsAt: shopRecord?.trialEndsAt,
    });
    return { emailQueued };
  }

  const [resolveResponse] = await resolveAll([resolveUsageLineItem(context)]);
  if (resolveResponse.error || !resolveResponse.data) {
    // Shouldn't normally happen here since the caller already checked this
    // gate before calling createOrderAndPrize, but guard anyway.
    error(ctx, "No active usage subscription at usage-charge time", {
      orderID,
      error: resolveResponse.error ?? "no usage line item",
    });
    return { emailQueued };
  }
  const usageLineItem = resolveResponse.data;

  const [recordCreateResponse] = await resolveAll([
    appUsageRecordCreate(
      context,
      {
        id: usageLineItem.id,
        currencyCode: usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
      },
      {
        shopMoney: subtotalShopMoney,
        presentmentMoney: subtotalPresentmentMoney,
      },
      `[Order #${orderNumber}] Credit order fee - 1.9% of ${subtotalShopMoney.amount} ${subtotalShopMoney.currencyCode}`,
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
    error(
      ctx,
      `CRITICAL: usage charge ${recordCreateResponse.data} succeeded for Order #${orderNumber} but failed to persist — retry may double-charge`,
      persistErr,
    );
  }

  return { emailQueued, usageChargeId: recordCreateResponse.data };
}