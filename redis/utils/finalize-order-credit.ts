import { resolveAll, buildGameLink } from "redis/utils";
import { emailQueue } from "redis/queue";
import { EmailJobData } from "redis/types";
import { getShopDetails } from "redis/api/shopify/shop.server";
import { appUsageRecordCreate, resolveUsageLineItem } from "redis/api";
import { sendKlaviyoEvent } from "app/api/klaviyo.server";
import { log, error } from "app/utils/logger";
import db from "app/db.server";
import { IOrderLineItem, ShopContext } from "app/definitions/types";
import { isFeatureEnabled } from "app/utils/feature-flag.server";
import { isWithinTrial } from "app/utils/billing.server";
import {
  checkActiveSubscription,
  hasActiveBillingCycle,
  reportUsageEvent,
} from "redis/api/shopify/billing.server";
import { USAGE_FEE_RATE } from "./billing";
import { Prisma } from "@prisma/client";

interface FinalizeOrderCreditParams {
  context: ShopContext;
  orderID: string;
  orderNumber: number;
  spentAmount: number;
  editID?: string | null;
  contactEmail?: string;
  billingName?: string;
  gameToken: string;
  hmac: string;
  subtotalShopMoney: { amount: string; currencyCode: string };
  subtotalPresentmentMoney: { amount: string; currencyCode: string };
  alreadyExisted: boolean;
  remainingCredit: number;
  lineItems: IOrderLineItem[];
}

/**
 * Everything that happens AFTER an OrderAndPrize row gets credit for the
 * first time: sending the "Credits Earned" notification (via Klaviyo if
 * connected, otherwise the Resend gamification-link email) and billing the
 * merchant's usage-based subscription for this credit grant.
 *
 * Shared between order.worker.ts (normal order-creation path) and
 * order-edit.worker.ts (fallback path — an order that earned 0 credit at
 * creation but now qualifies after an upsell addition).
 */
export async function finalizeOrderCreditGrant(
  params: FinalizeOrderCreditParams,
): Promise<{ emailQueued: boolean; usageChargeId?: string }> {
  const ctx = "utils/finalize-order-credit.ts";
  const {
    context,
    orderID,
    orderNumber,
    spentAmount,
    editID = null,
    contactEmail,
    billingName,
    gameToken,
    hmac,
    subtotalShopMoney,
    subtotalPresentmentMoney,
    alreadyExisted,
    remainingCredit,
    lineItems,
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
      // Klaviyo owns this email once connected — Resend is the
      // fallback for shops that haven't connected it.
      const klaviyoIntegration = await db.integration.findUnique({
        where: { shop_provider: { shop: context.shop, provider: "KLAVIYO" } },
      });
      const klaviyoFeatureEnabled = await isFeatureEnabled("klaviyo", context.shop);
      const useKlaviyo = !!klaviyoIntegration && klaviyoFeatureEnabled;

      if (useKlaviyo) {
        const klaviyoSent = await sendKlaviyoEvent(context.shop, {
          eventName: "Credits Earned",
          email: contactEmail,
          uniqueId: `${orderID}-credits-earned`,
          properties: {
            "Order ID": orderID,
            "Order Number": orderNumber,
            "Order Amount": spentAmount,
            "New Balance": remainingCredit,
            "Store Name": shopResponse.data.name,
            "Customer Name": billingName ?? null,
            "Game Link": buildGameLink(context.shop, gameToken, hmac),
          },
          profileProperties: {
            "ShopXR Points Balance": remainingCredit,
          },
        });

        if (klaviyoSent) {
          log(ctx, "Credits Earned sent via Klaviyo", { orderID, contactEmail });
        } else {
          error(ctx, "Klaviyo send failed or unavailable, falling back to Resend", { orderID, contactEmail });
          await emailQueue.add("gamification-link", {
            type: "gamification-link",
            recipient: { name: billingName ?? "there", email: contactEmail },
            sender: { name: shopResponse.data.name },
            link: buildGameLink(context.shop, gameToken, hmac),
          } as EmailJobData);
          emailQueued = true;
        }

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
    error(ctx, "No active usage subscription at usage-charge time", {
      orderID,
      error: resolveResponse.error,
    });
  }
  const usageLineItem = resolveResponse.data;

  let chargeID: string | undefined;
  let chargeAmountUSD: number | undefined;

  if (usageLineItem) {
    // Shop is still on the legacy Billing API subscription.
    const [recordCreateResponse] = await resolveAll([
      appUsageRecordCreate(
        context,
        {
          id: usageLineItem.id,
          currencyCode:
            usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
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
    chargeID = recordCreateResponse.data;
  } else {
    // No legacy subscription — shop should be on Shopify App Pricing instead.
    const hasAppPricingSubscription = await checkActiveSubscription(
      context.shop,
      context.accessToken!
    );
    if (!hasAppPricingSubscription) {
      error(
        ctx,
        "No active usage subscription at usage-charge time (neither legacy nor App Pricing)",
        {
          orderID,
        },
      );
      return { emailQueued };
    }

    const isInTrial = !(await hasActiveBillingCycle(context.shop, context.accessToken!));
    if (isInTrial) {
      log(ctx, "Shop is within App Pricing trial (no active billing cycle), skipping usage charge", {
        orderID,
      });
      return { emailQueued };
    }

    try {
      const result = await reportUsageEvent(
        context.shop,
        context.accessToken!,
        orderID,
        editID,
        Number(subtotalShopMoney.amount),
        subtotalShopMoney.currencyCode,
      );
      chargeID = result.idempotencyKey;
      // Store the actual dollar amount Shopify will bill (reported value
      // × the meter's per-unit rate), not the raw reported value itself —
      // this is what updateOrderStatus's cancellation reconciliation sums
      // directly against legacy AppUsageRecord amounts, which are already
      // real billed dollars.
      chargeAmountUSD = result.usdAmount * USAGE_FEE_RATE;
       log(ctx, "reportUsageEvent succeeded", {
        orderID,
        idempotencyKey: chargeID,
        reportedValueUSD: result.usdAmount,
        billedAmountUSD: chargeAmountUSD,
       });
    } catch (reportErr) {
      throw new Error(
        `Usage charge failed: ${reportErr instanceof Error ? reportErr.message : reportErr}`,
      ); // → BullMQ retry
    }
  }

  try {
    const chargedLineItems: Record<string, number> = {};
    for (const item of lineItems) {
      if (item.amount > 0) {
        chargedLineItems[item.lineItemID] = item.amount;
      }
    }

    await db.orderAndPrize.update({
      where: { id: BigInt(orderID) },
      data: {
        usageChargeId: chargeID,
        ...(chargeAmountUSD !== undefined
          ? { usageChargeAmountUSD: chargeAmountUSD }
          : {}),
        ...(Object.keys(chargedLineItems).length > 0
          ? { chargedLineItems: chargedLineItems as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });
    log(ctx, "Persisted usageChargeId to db", {
      orderID,
      usageChargeId: chargeID,
      usageChargeAmountUSD: chargeAmountUSD,
      chargedLineItemCount: Object.keys(chargedLineItems).length,
    });
  } catch (persistErr) {
    error(
      ctx,
      `CRITICAL: usage charge ${chargeID} succeeded for Order #${orderNumber} but failed to persist — retry may double-charge`,
      persistErr,
    );
  }

  return { emailQueued, usageChargeId: chargeID };
}
