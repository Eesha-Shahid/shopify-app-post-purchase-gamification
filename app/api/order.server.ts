import { redirect } from "@remix-run/node";
import { IOrder, IOrderAndPrize, IShopifyOrder } from "app/definitions/types";
import {
  resolveAll,
  prepareSuccessResponse,
  prepareFailedResponse,
} from "app/utils";
import { HttpError } from "app/utils/error";
import { authenticate } from "./shopify.server";
import { GET_ORDER, GET_ORDERS_LIST } from "./shopify/query";
import { AdminApiContextWithoutRest } from "node_modules/@shopify/shopify-app-remix/dist/ts/server/clients";
import { addVariantsToOrder } from "./shopify/shopify.server";

const getOrderByID = async (
  request: Request,
  orderID: number,
): Promise<Response> => {
  try {
    const { admin } = await authenticate.admin(request);

    if (!admin) {
      return redirect("/app/auth");
    }

    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const [response] = await resolveAll([admin.graphql(GET_ORDER(orderID))]);
    if (response.error) throw new Error(response.error);
    if (!response.data) throw new HttpError("Invalid Order ID", 400);

    const { order } = response.data;

    const data = {
      id: order.id,
      orderNumber: Number(order.name.replace(/^#/, "")),
      amountSpent: order.totalPriceSet.presentmentMoney.amount,
      customerName: order.customer.displayName,
    } as IOrder;

    return prepareSuccessResponse(data, "Fetched Order Successfully");
  } catch (error: any) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Order");
  }
};

const getOrdersList = async (
  admin: AdminApiContextWithoutRest,
  startDate?: string,
  endDate?: string,
): Promise<Response> => {
  try {
    let hasNextPage = true;
    let endCursor: string | null = null;
    const allOrders: any[] = [];

    while (hasNextPage) {
      const [response] = await resolveAll([
        admin.graphql(GET_ORDERS_LIST(endCursor, startDate, endDate)),
      ]);
      if (response.error) throw new Error(response.error);

      const { edges, pageInfo } = response.data.orders;
      allOrders.push(...edges.map((edge: any) => edge.node));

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
      const gross = parseFloat(
        order.subtotalPriceSet?.shopMoney?.amount ?? "0",
      );
      const discounts = parseFloat(
        order.totalDiscountsSet?.shopMoney?.amount ?? "0",
      );
      const refunded = parseFloat(
        order.totalRefundedSet?.shopMoney?.amount ?? "0",
      );
      totalRevenue += gross - discounts - refunded;
    }
    return prepareSuccessResponse(
      totalRevenue,
      "Total Revenue Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Total Revenue");
  }
};

const getAdditionalRevenue = async (
  orders: IShopifyOrder[],
  ordersAndPrizes: IOrderAndPrize[],
): Promise<Response> => {
  try {
    if (!orders || orders.length === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    const gamificationOrderIDs = new Set(
      (ordersAndPrizes || []).map((o) => o.id),
    );

    const gamificationOrders = orders.filter((order) => {
      const shopifyOrderId = Number(order.id.split("/").pop());
      return gamificationOrderIDs.has(shopifyOrderId);
    });

    const [totalRevenue] = await resolveAll([
      getTotalRevenue(gamificationOrders),
    ]);

    return prepareSuccessResponse(
      totalRevenue.data,
      "Additional Revenue Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Additional Revenue");
  }
};

/**
 * Calculate Average Order Value (AOV).
 * Formula: (gross - discounts - refunds) / numberOfOrders
 */
const getAverageOrderValue = async (
  orders: IShopifyOrder[],
): Promise<Response> => {
  try {
    if (!orders || orders.length === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    const [totalRevenue] = await resolveAll([getTotalRevenue(orders)]);
    const averageOrderValue = parseFloat(
      (totalRevenue.data / orders.length).toFixed(2),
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
  admin: AdminApiContextWithoutRest,
  orderID: number,
  productVariants: number[],
) => {
  try {
    const [response] = await resolveAll([
      addVariantsToOrder(
        admin,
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
  getAdditionalRevenue,
  getAverageOrderValue,
  addFreeProductsToOrder,
};
