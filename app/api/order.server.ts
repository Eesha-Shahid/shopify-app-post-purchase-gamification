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
import { GET_ORDER, GET_ORDERS_LIST } from "./shopify/query";
import { addVariantsToOrder } from "./shopify/shopify.server";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { unauthenticated } from "app/shopify.server";

const getOrderByID = async (
  admin: AdminApiContext,
  orderID: number,
  shop?: string,
): Promise<Response> => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const [response] = await resolveAll([admin.graphql(GET_ORDER(orderID))]);
    if (response.error) {
      throw new Error(
        `Shopify GraphQL request failed for order ${orderID}: ${response.error}`,
      );
    }
    if (!response.data) {
      throw new HttpError(
        `No data returned from Shopify for order ${orderID}`,
        400,
      );
    }

    const body = response.data;
    const order = body.order as IShopifyOrder;

    if (!order) {
      throw new HttpError(
        `Order ${orderID} not found on Shopify (gid://shopify/Order/${orderID}) — likely deleted, or belongs to a different shop than ${shop ?? "unknown"}`,
        400,
      );
    }

    const refundedLineItems = (order.refunds ?? []).flatMap((refund: any) =>
      (refund.refundLineItems?.edges ?? []).map((edge: any) => ({
        lineItemID: edge.node.lineItem.id,
        refundedAmount: Number(edge.node.subtotalSet.shopMoney.amount),
      })),
    );

    const refundedProductAmount = (refundedLineItems ?? []).reduce(
      (sum, r) => sum + r.refundedAmount,
      0,
    );
    const netProductCost = Math.max(
      Number(order.subtotalPriceSet.shopMoney.amount) - refundedProductAmount,
      0,
    );

    const data = {
      id: order.id,
      orderNumber: Number(order.name.replace(/^#/, "")),
      spentAmount: Number(order.totalPriceSet.shopMoney.amount),
      refundAmount: Number(order.totalRefundedSet.shopMoney.amount),
      subtotalAmount: netProductCost,
      netAmount: Number(order.netPaymentSet.shopMoney.amount),
      customerName: order.customer.displayName,
      customerEmail: order.customer.defaultEmailAddress?.emailAddress,
      // customerPhone: order.customer.defaultPhoneNumber?.phoneNumber,
    } as Partial<IOrder> & { id: string };

    return prepareSuccessResponse(data, "Fetched Order Successfully");
  } catch (error: unknown) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, `Failed to Fetch Order ${orderID}`);
  }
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
): Promise<Response> => {
  try {
    let hasNextPage = true;
    let endCursor: string | null = null;
    const allOrders: IOrder[] = [];

    while (hasNextPage) {
      const [response] = await resolveAll([
        admin.graphql(GET_ORDERS_LIST(endCursor, startDate, endDate)),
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
  getOrderByID,
  getOrdersList,
  getRevenueDistribution,
  getAverageOrderValue,
  addFreeProductsToOrder,
  getCustomerDetails
};
