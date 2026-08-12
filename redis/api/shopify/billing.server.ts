import { APP_USAGE_RECORD_CREATE } from "./mutation";
import { ShopContext, ShopifyMutationError } from "app/definitions/types";
import { prepareSuccessResponse, prepareFailedResponse } from "app/utils";
import { convertCurrency } from "app/utils/currency";
import { HttpError } from "app/utils/error";
import { GET_CURRENT_APP } from "./query";

const findUsageLineItem = (activeSubscriptions: any[]) => {
  for (const sub of activeSubscriptions) {
    const lineItem = sub.lineItems?.find(
      (li: any) => li.plan?.pricingDetails?.__typename === "AppUsagePricing",
    );
    if (lineItem) return lineItem;
  }
  return null;
};

const resolveUsageLineItem = async (context: ShopContext) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: GET_CURRENT_APP,
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to fetch current app installation from Shopify");
    }

    const { currentAppInstallation } = body.data;

    const usageLineItem = findUsageLineItem(
      currentAppInstallation.activeSubscriptions,
    );
    return prepareSuccessResponse(
      usageLineItem,
      usageLineItem ? "Found" : "Not found",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Resolve Usage Line Item");
  }
};


// TODO: revisit after App Pricing migration
const appUsageRecordCreate = async (
  context: ShopContext,
  usageLineItem: { id: string; currencyCode: string },
  order: {
    shopMoney: { amount: string; currencyCode: string };
    presentmentMoney: { amount: string; currencyCode: string };
  },
  description: string,
) => {
  try {
    const subscriptionLineItemId = usageLineItem.id;
    const subscriptionCurrency = usageLineItem.currencyCode;

    let baseAmount: number;
    let conversionNote = "";

    if (order.shopMoney.currencyCode === subscriptionCurrency) {
      baseAmount = Number(order.shopMoney.amount);
    } else if (order.presentmentMoney.currencyCode === subscriptionCurrency) {
      baseAmount = Number(order.presentmentMoney.amount);
    } else {
      // Neither order currency matches the subscription's billing currency.
      // Convert the shop's native amount to the subscription currency.
      const rawAmount = Number(order.shopMoney.amount);
      baseAmount = await convertCurrency(
        rawAmount,
        order.shopMoney.currencyCode,
        subscriptionCurrency,
      );
      conversionNote = ` (converted from ${rawAmount} ${order.shopMoney.currencyCode})`;
    }

    const amount = baseAmount * 0.019;
    const createResponse = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: APP_USAGE_RECORD_CREATE,
          variables: {
            subscriptionLineItemId,
            description: description + conversionNote,
            price: {
              amount: amount.toFixed(2),
              currencyCode: subscriptionCurrency,
            },
          },
        }),
      },
    );
  
    const body = await createResponse.json();
    if (!createResponse.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to fetch order from Shopify");
    }

    const { appUsageRecord, userErrors } =
      body.data.appUsageRecordCreate;

    if (userErrors.length > 0) {
      throw new HttpError(
        userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      appUsageRecord.id,
      "App Usage Record Created Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Create App Usage Record");
  }
};

export { resolveUsageLineItem, appUsageRecordCreate }