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

const getOrderByID = async (
  admin: AdminApiContext,
  orderID: number,
): Promise<Response> => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const [response] = await resolveAll([admin.graphql(GET_ORDER(orderID))]);
    if (response.error) throw new Error(response.error);
    if (!response.data) throw new HttpError("Invalid Order ID", 400);

    const { order } = response.data;

    const data = {
      id: order.id,
      orderNumber: Number(order.name.replace(/^#/, "")),
      spentAmount: Number(order.totalPriceSet.presentmentMoney.amount),
      refundAmount: Number(order.totalRefundedSet.presentmentMoney.amount),
      netAmount: Number(order.netPaymentSet.presentmentMoney.amount),
      customerName: order.customer.displayName,
      customerEmail: order.customer.defaultEmailAddress?.emailAddress,
      customerPhone: order.customer.defaultPhoneNumber?.phoneNumber,
    } as IOrder;

    return prepareSuccessResponse(data, "Fetched Order Successfully");
  } catch (error: unknown) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Order");
  }
};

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
      "Additional Revenue Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Additional Revenue");
  }
};

function computeOrderGrossAndDiscount(order: IShopifyOrder) {
  let grossProduct = 0; // gross before discounts (products only)
  let discountsTotal = 0; // total discounts applied to this order

  for (const li of order.lineItems.nodes) {
    const unit = Number(li.originalUnitPriceSet.shopMoney.amount);
    const qty = li.quantity;

    // Gross = unit price before discounts * quantity
    grossProduct += unit * qty;

    // Sum all discount allocations on this line
    for (const alloc of li.discountAllocations ?? []) {
      const allocAmount = Number(alloc.allocatedAmountSet.shopMoney.amount);
      discountsTotal += allocAmount;
    }
  }

  return { grossProduct, discountsTotal };
}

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
      const { grossProduct, discountsTotal } =
        computeOrderGrossAndDiscount(order);
      const productRevenue = (grossProduct - discountsTotal).toFixed(2);
      totalRevenue += parseFloat(productRevenue);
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
};
