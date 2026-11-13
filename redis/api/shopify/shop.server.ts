import { ShopContext } from "app/definitions/types";
import { prepareFailedResponse, prepareSuccessResponse } from "app/utils";
import { SHOP_SHOW } from "./query";
import { log } from "app/utils/logger";

const getShopDetails = async (context: ShopContext) => {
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
          query: SHOP_SHOW,
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to fetch order from Shopify");
    }
    
    const { shop } = body.data;

    return prepareSuccessResponse(
      shop,
      "Shop Details Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Shop Details");
  }
};

const isDevelopmentStore = async (context: ShopContext): Promise<boolean> => {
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
          query: SHOP_SHOW
        }),
      },
    );

    const body = await response.json();

    if (!response.ok || body.errors || !body.data?.shop?.plan) {
      console.error("GraphQL error:", body.errors ?? body);
      return false;
    }

    const { myshopifyDomain, plan } = body.data.shop;
    log(myshopifyDomain, `isDevelopmentStore: ${plan.partnerDevelopment}`);

    return plan.partnerDevelopment === true;
  } catch (err) {
    console.error("[shop.server.ts/isDevelopmentStore] isDevelopmentStore failed, defaulting to live:", err);
    return false;
  }
};

export { getShopDetails, isDevelopmentStore }