import { log } from "app/utils/logger";
import { GET_ORDER } from "./query";
import { IOrder, ShopContext } from "app/definitions/types";
import { cache } from "redis/lib/cache.server";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { addVariantsToOrder } from "app/api/shopify/shopify.server";

const getOrderByID = async (
  context: { shop: string; accessToken: string },
  orderID: number,
): Promise<(IOrder & { note: string }) | null> => {
  const response = await fetch(
    `https://${context.shop}/admin/api/2025-10/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": context.accessToken,
      },
      body: JSON.stringify({
        query: GET_ORDER,
        variables: {
          id: `gid://shopify/Order/${orderID}`,
        },
      }),
    },
  );

  const body = await response.json();
  if (!response.ok || body.errors) {
    console.error("GraphQL error:", body.errors ?? body);
    throw new Error("Failed to fetch order from Shopify");
  }

  const { order } = body.data;

  const data = {
    id: order.id,
    orderNumber: Number(order.name.replace(/^#/, "")),
    customerName: order.customer.displayName,
    customerEmail: order.customer.defaultEmailAddress?.emailAddress,
    customerPhone: order.customer.defaultPhoneNumber?.phoneNumber,
  };

  return data as IOrder & { note: string };
};

const getOrderByIDCached = async (
  context: ShopContext,
  orderID: number,
): Promise<(IOrder & { note: string }) | null> => {
  // 1. Check Redis first
  const cached = await cache.order.get(context.shop, orderID);
  if (cached) {
    log("cache", "Order cache hit", { orderID });
    return cached;
  }

  // 2. Miss — fetch from Shopify
  const order = await getOrderByID(context, orderID);
  console.log({ order });
  if (!order) return null;

  // 3. Store in Redis for next time
  await cache.order.set(context.shop, orderID, order);
  log("cache", "Order cached", { orderID });

  return order;
};

const addFreeProductsToOrder = async (
  context: ShopContext,
  orderID: number,
  productVariants: number[],
) => {
  try {
    const [response] = await resolveAll([
      addVariantsToOrder(
        context,
        orderID,
        productVariants,
        true,
        true,
        "Added free product for game reward",
      ),
    ]);
    if (response.error) throw new Error(response.error);

    return prepareSuccessResponse(
      response.data,
      `Free ${productVariants.length === 1 ? "Product" : "Products"} Added To Order Successfully`,
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      `Failed to Add Free ${productVariants.length === 1 ? "Product" : "Products"} To Order`,
    );
  }
};

export { getOrderByID, addFreeProductsToOrder, getOrderByIDCached };
