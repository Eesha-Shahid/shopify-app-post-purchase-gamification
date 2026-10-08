import {
  getGroupedOrders,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { IShopifyOrder } from "app/definitions/types";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { getOrdersList } from "app/api";
import { HttpError } from "app/utils/error";
import { GET_CUSTOMER_ORDERS_TOTALS } from "./shopify/query";

const getReturningCustomerRate = async (
  admin: AdminApiContext,
  startDate: string,
  endDate: string,
) => {
  try {
    const [orders] = await resolveAll([getOrdersList(admin)]);
    if (orders.error) throw new Error(orders.error);

    const groupedOrders = getGroupedOrders(orders.data);
    const ordersCount = groupedOrders.size;

    if (ordersCount === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    let customersInPeriod = 0;
    let returningCustomers = 0;
    // Calculate returning customers
    for (const orders of groupedOrders.values()) {
      // Orders within the period
      const periodOrders = orders.filter((d: Date) => d >= start && d <= end);

      if (periodOrders.length > 0) {
        customersInPeriod++;

        // Did this customer have an order before the period?
        const hadBefore = orders.some((d: Date) => d < start);
        if (hadBefore) {
          returningCustomers++;
        }
      }
    }

    const returningCustomerRate =
      ordersCount > 0 && returningCustomers > 0 && customersInPeriod > 0
        ? ((returningCustomers / customersInPeriod) * 100).toFixed(2)
        : 0;

    return prepareSuccessResponse(
      Number(returningCustomerRate),
      "Returning Customer Rate Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Returning Customer Rate",
    );
  }
};

// const getAverageCustomerValue = async (
//   averageOrderValue: number,
//   totalOrders: number,
//   totalCustomers: number,
// ) => {
//   try {
//     const averagePurchaseValue =
//       totalCustomers > 0 ? totalOrders / totalCustomers : 0;
//     const averageCustomerValue = (
//       averageOrderValue * averagePurchaseValue
//     ).toFixed(2);
//     return prepareSuccessResponse(
//       averageCustomerValue,
//       "Average Customer Value Fetched Successfully",
//     );
//   } catch (error) {
//     return prepareFailedResponse(
//       error,
//       "Failed to Fetch Average Customer Value",
//     );
//   }
// };

// const getAverageCustomerLifespan = async (
//   groupedOrders: Map<string, Date[]>,
// ) => {
//   try {
//     if (!groupedOrders || groupedOrders.size === 0) {
//       return prepareSuccessResponse(0, "No orders found");
//     }

//     const DAY_MS = 1000 * 60 * 60 * 24;
//     let totalLifespanDays = 0;

//     for (const dates of groupedOrders.values()) {
//       if (dates.length < 2) {
//         totalLifespanDays += 1; // Single-order customer = 1 day
//         continue;
//       }

//       const times = dates.map((d) => d.getTime());
//       const minTime = Math.min(...times);
//       const maxTime = Math.max(...times);

//       // Lifespan in days, at least 1 day
//       const lifespanDays = Math.max(
//         1,
//         Math.round((maxTime - minTime) / DAY_MS),
//       );
//       totalLifespanDays += lifespanDays;
//     }

//     const averageCustomersLifespan = totalLifespanDays / groupedOrders.size;

//     return prepareSuccessResponse(
//       +averageCustomersLifespan.toFixed(2),
//       "Average Customer Lifespan Fetched Successfully",
//     );
//   } catch (error) {
//     return prepareFailedResponse(
//       error,
//       "Failed to Fetch Average Customer Lifespan",
//     );
//   }
// };

// const getAverageCustomerLifetimeValue = async (
//   orders: IShopifyOrder[],
//   averageOrderValue: number,
//   dateRange: { startDate: string; endDate: string },
// ) => {
//   try {
//     const groupedOrders = getGroupedOrders(orders);
//     const customersCount = groupedOrders.size;

//     if (customersCount === 0) {
//       return prepareSuccessResponse(0, "No customers found");
//     }

//     const [
//       averageCustomerValue, averageCustomerLifespan] = await resolveAll([
//       getAverageCustomerValue(averageOrderValue, orders.length, customersCount),
//       getAverageCustomerLifespan(groupedOrders),
//     ]);
//     const error = averageCustomerValue.error ?? averageCustomerLifespan.error;
//     if (error) throw new Error(error);

//     const DAY_MS = 1000 * 60 * 60 * 24;

//     const start = new Date(dateRange.startDate);
//     const end = new Date(dateRange.endDate);

//     const numberOfDays =
//       Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;

//     const averageCustomerLifetimeValue = +(
//       (averageCustomerValue.data / numberOfDays) * averageCustomerLifespan.data
//     ).toFixed(2);
//     return prepareSuccessResponse(
//       averageCustomerLifetimeValue,
//       "Average Customer Lifetime Value Fetched Successfully",
//     );
//   } catch (error) {
//     return prepareFailedResponse(
//       error,
//       "Failed to Fetch Average Customer Lifetime Value",
//     );
//   }
// };

const getCustomerOrderTotals = async (
  admin: AdminApiContext,
  customerID: string,
): Promise<Response> => {
  try {
    if (!customerID) throw new HttpError("Missing Customer ID", 400);

    const query = process.env.NODE_ENV === "production" ? "-test:true" : "test:true";

    let totalAmount = 0;
    let cursor: string | null = null;
    let hasNextPage = true;

    while (hasNextPage) {
      const [response] = await resolveAll([
        admin.graphql(GET_CUSTOMER_ORDERS_TOTALS, {
          variables: {
            customerID,
            cursor,
            query
          }
        }),
      ]);
      if (response.error) throw new Error(response.error);
      if (!response.data) throw new HttpError("Invalid Customer ID", 400);
  
      const { orders } = response.data.customer;
  
      for (const edge of orders.edges) {
        const { totalPriceSet } = edge.node;
        const amountSpent = Number(totalPriceSet.shopMoney.amount);
        totalAmount += amountSpent;
      }
  
      hasNextPage = orders.pageInfo.hasNextPage;
      cursor = orders.pageInfo.endCursor;
    }

    return prepareSuccessResponse(totalAmount, "Fetched Order Successfully");
  } catch (error: unknown) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Order");
  }
};

const getAverageCustomerLifetimeValue = async (
  admin: AdminApiContext,
  orders: IShopifyOrder[],
) => {
  try {
    const groupedOrders = getGroupedOrders(orders);
    const customersCount = groupedOrders.size;

    if (customersCount === 0) {
      return prepareSuccessResponse(0, "No customers found");
    }

    let purchaseValue = 0;
    const errors = [];
    for (const [customerId] of groupedOrders) {
      const [customerTotal] = await resolveAll([getCustomerOrderTotals(admin, customerId)]);
      if (customerTotal.error) errors.push(`[${customerId}] ${customerTotal.data.error}`)
      purchaseValue += customerTotal.data;
    }

    if (errors.length > 0) throw new Error(errors.toString())

    const averageCustomerLifetimeValue = Number(
      (purchaseValue / customersCount).toFixed(2),
    );
    return prepareSuccessResponse(
      averageCustomerLifetimeValue,
      "Average Customer Lifetime Value Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Average Customer Lifetime Value",
    );
  }
};

export { getReturningCustomerRate, getAverageCustomerLifetimeValue };
