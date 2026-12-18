import {
  IOrder,
  IOrderAndPrize,
  IShopifyOrder,
  ShopContext,
} from "app/definitions/types";
import {
  resolveAll,
  prepareSuccessResponse,
  prepareFailedResponse,
} from "app/utils";
import { HttpError } from "app/utils/error";
import { GET_ORDER_SUMMARIES, GET_ORDERS_LIST } from "./shopify/query";
import {
  graphqlWithThrottleRetry,
  sleep,
} from "app/utils/shopify-throttle.server";
import { addVariantsToOrder } from "./shopify/shopify.server";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { unauthenticated } from "app/shopify.server";

// Shopify caps a single query at 1,000 cost points, which bounds the batch size.
const ORDER_SUMMARY_BATCH_SIZE = 25;

type MoneyBag = { shopMoney: { amount: string } };

type OrderSummaryNode = {
  id: string;
  customer: { displayName: string } | null;
  totalPriceSet: MoneyBag;
  subtotalPriceSet: MoneyBag;
  totalRefundedSet: MoneyBag;
  refunds: {
    refundLineItems: { edges: { node: { subtotalSet: MoneyBag } }[] };
  }[];
};

export type OrderSummary = {
  spentAmount: number;
  refundAmount: number;
  subtotalAmount: number;
  customerName: string;
};

const toOrderSummary = (
  order: OrderSummaryNode & { customer: { displayName: string } },
): OrderSummary => {
  const refundedProductAmount = order.refunds
    .flatMap((refund) => refund.refundLineItems.edges)
    .reduce(
      (sum, { node }) => sum + Number(node.subtotalSet.shopMoney.amount),
      0,
    );

  return {
    spentAmount: Number(order.totalPriceSet.shopMoney.amount),
    refundAmount: Number(order.totalRefundedSet.shopMoney.amount),
    subtotalAmount: Math.max(
      Number(order.subtotalPriceSet.shopMoney.amount) - refundedProductAmount,
      0,
    ),
    customerName: order.customer.displayName,
  };
};

// Keyed by numeric order ID. Orders Shopify doesn't return (deleted, or no
// customer) are absent. A batch that still fails after retries throws, so
// callers never get a silently partial result.
const getOrderSummariesByIDs = async (
  admin: AdminApiContext,
  orderIDs: number[],
): Promise<Map<number, OrderSummary>> => {
  const summaries = new Map<number, OrderSummary>();
  let cooldownMs = 0;
  for (let i = 0; i < orderIDs.length; i += ORDER_SUMMARY_BATCH_SIZE) {
    const batch = orderIDs.slice(i, i + ORDER_SUMMARY_BATCH_SIZE);
    await sleep(cooldownMs);

    const response = await graphqlWithThrottleRetry<{
      nodes: (OrderSummaryNode | null)[];
    }>(admin, GET_ORDER_SUMMARIES, {
      ids: batch.map((id) => `gid://shopify/Order/${id}`),
    });
    cooldownMs = response.cooldownMs;

    // `nodes` comes back in the same order as the requested IDs.
    response.data.nodes.forEach((order, index) => {
      const customer = order?.customer;
      if (order && customer) {
        summaries.set(batch[index], toOrderSummary({ ...order, customer }));
      }
    });
  }

  return summaries;
};

async function getCustomerDetails(
  shop: string,
  customerID: number,
): Promise<{ email: string | null; name: string | null }> {
  try {
    const { admin } = await unauthenticated.admin(shop);
    const response = await admin.graphql(
      `#graphql
      query GetCustomerDetails($id: ID!) {
        customer(id: $id) {
          email
          firstName
        }
      }`,
      { variables: { id: `gid://shopify/Customer/${customerID}` } },
    );
    const result = await response.json();
    return {
      email: result.data?.customer?.email ?? null,
      name: result.data?.customer?.firstName ?? null,
    };
  } catch (err) {
    console.error(`[shopify] Failed to fetch customer details for ${customerID}:`, err);
    return { email: null, name: null };
  }
}

const getOrdersList = async (
  admin: AdminApiContext,
  startDate?: string,
  endDate?: string,
  inUTC = false,
): Promise<Response> => {
  try {
    let hasNextPage = true;
    let endCursor: string | null = null;
    const allOrders: IOrder[] = [];

    while (hasNextPage) {
      const [response] = await resolveAll([
        admin.graphql(GET_ORDERS_LIST(endCursor, startDate, endDate, inUTC)),
      ]);
      if (response.error) throw new Error(response.error);

      const { edges, pageInfo } = response.data.orders;
      allOrders.push(...edges.map((edge: { node: IOrder }) => edge.node));

      hasNextPage = pageInfo.hasNextPage;
      endCursor = pageInfo.endCursor;
    }

    return prepareSuccessResponse(
      allOrders,
      "Fetched Orders List Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Orders List");
  }
};

const getTotalRevenue = async (orders: IShopifyOrder[]): Promise<Response> => {
  try {
    let totalRevenue = 0;
    for (const order of orders) {
      // The total price of the order
      // including taxes, discounts, shipping, adjustments
      const netRevenue = Number(order.currentTotalPriceSet.shopMoney.amount);
      totalRevenue += netRevenue;
    }
    return prepareSuccessResponse(
      totalRevenue,
      "Total Revenue Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Total Revenue");
  }
};

const getRevenueDistribution = async (
  orders: IShopifyOrder[],
  ordersAndPrizes: IOrderAndPrize[],
): Promise<Response> => {
  try {
    if (!orders || orders.length === 0) {
      return prepareSuccessResponse(
        {
          gamificationRevenue: 0,
          normalRevenue: 0,
        },
        "No orders found",
      );
    }

    const gamificationOrderIDs = new Set(
      (ordersAndPrizes || []).map((o) => o.id),
    );

    const gamifiedOrders = orders.filter((order) => {
      const shopifyOrderId = Number(order.id.split("/").pop());
      return gamificationOrderIDs.has(shopifyOrderId);
    });

    const [gamificationRevenue, normalRevenue] = await resolveAll([
      getTotalRevenue(gamifiedOrders),
      getTotalRevenue(orders),
    ]);
    if (gamificationRevenue.error) throw new Error(gamificationRevenue.error);
    if (normalRevenue.error) throw new Error(normalRevenue.error);

    return prepareSuccessResponse(
      {
        gamificationRevenue: gamificationRevenue.data,
        normalRevenue: normalRevenue.data,
      },
      "Revenue Distribution Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Revenue Distribution");
  }
};

/**
 * Measure the average amount spent at checkout every time a customer places an order.
 *
 * Uses original order totals at the time of creation (excluding taxes, shipping, duties, additional fees, and discounts),
 * and ignores later adjustments (edits, exchanges, returns, refunds).
 *
 * Approximate formula (Shopify-style AOV):
 *   AOV ≈ Σ(productRevenue) / numberOfOrders
 */
const getAverageOrderValue = async (
  orders: IShopifyOrder[],
): Promise<Response> => {
  try {
    if (!orders || orders.length === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    let totalRevenue = 0;
    for (const order of orders) {
      totalRevenue += parseFloat(
        order.originalTotalPriceSet.shopMoney.amount ?? "0",
      );
    }
    const averageOrderValue = parseFloat(
      (totalRevenue / orders.length).toFixed(2),
    );

    return prepareSuccessResponse(
      averageOrderValue,
      "Average Order Value Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Average Order Value");
  }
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

export {
  getOrderSummariesByIDs,
  getOrdersList,
  getRevenueDistribution,
  getAverageOrderValue,
  addFreeProductsToOrder,
  getCustomerDetails
};
