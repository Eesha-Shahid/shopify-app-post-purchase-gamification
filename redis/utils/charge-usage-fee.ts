import { appUsageRecordCreate, resolveUsageLineItem } from "redis/api";
import {
  checkActiveSubscription,
  getUsageBillingStatus,
  reportUsageEvent,
} from "redis/api/shopify/billing.server";
import { isWithinTrial } from "app/utils/billing.server";
import prisma from "app/db.server";
import { resolveAll } from "redis/utils";
import { USAGE_FEE_RATE } from "redis/utils/billing";
import { log, error } from "app/utils/logger";

interface ChargeUsageFeeParams {
  shop: string;
  accessToken: string;
  orderID: string;
  editID: string;
  shopAmount: number;
  presentmentAmount: number;
  shopCurrencyCode: string;
  presentmentCurrencyCode: string;
  description: string;
}

interface ChargeUsageFeeResult {
  chargeID?: string;
  chargeAmountUSD?: number;
  skipped?: "trial" | "no_subscription" | "no_usage_pricing";
}

export async function chargeUsageFee(
  params: ChargeUsageFeeParams,
): Promise<ChargeUsageFeeResult> {
  const ctx = "utils/charge-usage-fee.ts";
  const {
    shop,
    accessToken,
    orderID,
    editID,
    shopAmount,
    presentmentAmount,
    shopCurrencyCode,
    presentmentCurrencyCode,
    description,
  } = params;

  const shopRecord = await prisma.shop.findUnique({
    where: { domain: shop },
    select: { trialEndsAt: true },
  });

  if (isWithinTrial(shopRecord?.trialEndsAt ?? null)) {
    log(ctx, "Shop is within free trial window, skipping usage charge", {
      shop, orderID, editID,
    });
    return { skipped: "trial" };
  }

  const context = { shop, accessToken };
  const [resolveResponse] = await resolveAll([resolveUsageLineItem(context)]);
  const usageLineItem = resolveResponse.error ? null : resolveResponse.data;

  if (usageLineItem) {
    const [chargeResponse] = await resolveAll([
      appUsageRecordCreate(
        context,
        {
          id: usageLineItem.id,
          currencyCode:
            usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
        },
        {
          shopMoney: { amount: shopAmount.toFixed(2), currencyCode: shopCurrencyCode },
          presentmentMoney: {
            amount: presentmentAmount.toFixed(2),
            currencyCode: presentmentCurrencyCode,
          },
        },
        description,
      ),
    ]);
    if (chargeResponse.error) {
      throw new Error(`Usage charge failed: ${chargeResponse.error}`);
    }
    log(ctx, "appUsageRecordCreate succeeded", {
      shop, orderID, editID,
      idempotencyKey: chargeResponse.data.id,
      billedAmount: chargeResponse.data.amount,
      currencyCode: chargeResponse.data.currencyCode,
    });

    return { chargeID: chargeResponse.data.id };
  }

  const hasAppPricingSubscription = await checkActiveSubscription(
    shop,
    accessToken,
  );
  if (!hasAppPricingSubscription) {
    error(
      ctx,
      "No active usage subscription at charge time (neither legacy nor App Pricing)",
      { shop, orderID, editID },
    );
    return { skipped: "no_subscription" };
  }

  const usageBillingStatus = await getUsageBillingStatus(shop, accessToken);
  if (usageBillingStatus !== "billable") {
    log(
      ctx,
      usageBillingStatus === "trial"
        ? "Shop is within App Pricing trial (no active billing cycle), skipping usage charge"
        : "Shop's plan doesn't bill usage, skipping usage charge",
      { shop, orderID, editID },
    );
    return { skipped: usageBillingStatus };
  }

  try {
    const result = await reportUsageEvent(
      shop,
      accessToken,
      orderID,
      editID,
      shopAmount,
      shopCurrencyCode,
    );
    const chargeAmountUSD = result.usdAmount * USAGE_FEE_RATE;
    log(ctx, "reportUsageEvent succeeded", {
      shop, orderID, editID,
      idempotencyKey: result.idempotencyKey,
      reportedValueUSD: result.usdAmount,
      billedAmountUSD: chargeAmountUSD,
    });
    return {
      chargeID: result.idempotencyKey,
      chargeAmountUSD,
    };
  } catch (reportErr) {
    throw new Error(
      `Usage charge failed: ${reportErr instanceof Error ? reportErr.message : reportErr}`,
    );
  }
}