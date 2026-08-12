import { ShopContext } from "app/definitions/types";
import { prepareFailedResponse, prepareSuccessResponse } from "app/utils";
import { SHOP_SHOW } from "./query";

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

export { getShopDetails }