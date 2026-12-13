import {
  getGroupedOrders,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { IShopifyOrder } from "app/definitions/types";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { HttpError } from "app/utils/error";
import {
  GET_CUSTOMER_ORDER_HISTORY,
  GET_CUSTOMER_ORDERS_TOTALS,
} from "./shopify/query";
import {
  graphqlWithThrottleRetry,
  sleep,
} from "app/utils/shopify-throttle.server";

type CustomerHistory = {
  orderedBeforePeriod: boolean;
  orderedInPeriod: boolean;
  lifetimeTotal: number;
};

type CustomerOrderHistoryPage = {
  orders: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: {
      createdAt: string;
      customer: { id: string } | null;
      totalPriceSet: { shopMoney: { amount: string } };
    }[];
  };
};

/**
 * Returning customer rate and average customer lifetime value for a period,
 * from one pass over the shop's whole order history.
 *
 * Each page of orders is folded into a small per-customer summary and then
 * dropped, so memory grows with the number of customers, not orders. This
 * replaces fetching every order (with line items) into one array, and one
 * Admin API call per customer for lifetime totals, which together ran the
 * app server out of memory during the daily analytics sync.
 *
 * Definitions are unchanged:
 * - customers in period: customers with at least one order created in the period
 * - returning customers: those of them with an order created before the period
 * - lifetime value: each in-period customer's total of `totalPriceSet` over all
 *   of their orders, averaged over the in-period customers
 */
const getCustomerHistoryMetrics = async (
  admin: AdminApiContext,
  startDate: string,
  endDate: string,
) => {
  try {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    // Same test-order filter as the rest of the analytics queries.
    const query =
      process.env.NODE_ENV === "production" ? "-test:true" : "test:true";

    const customers = new Map<string, CustomerHistory>();
    let cursor: string | null = null;
    let hasNextPage = true;
    let cooldownMs = 0;

    while (hasNextPage) {
      await sleep(cooldownMs);
      const response: { data: CustomerOrderHistoryPage; cooldownMs: number } =
        await graphqlWithThrottleRetry<CustomerOrderHistoryPage>(
          admin,
          GET_CUSTOMER_ORDER_HISTORY,
          { cursor, query },
        );
      cooldownMs = response.cooldownMs;

      const { nodes, pageInfo } = response.data.orders;
      for (const order of nodes) {
        const customerID = order.customer?.id;
        if (!customerID) continue;

        const history = customers.get(customerID) ?? {
          orderedBeforePeriod: false,
          orderedInPeriod: false,
          lifetimeTotal: 0,
        };

        const createdAt = new Date(order.createdAt);
        if (createdAt < start) history.orderedBeforePeriod = true;
        else if (createdAt <= end) history.orderedInPeriod = true;

        history.lifetimeTotal += Number(order.totalPriceSet.shopMoney.amount);
        customers.set(customerID, history);
      }

      hasNextPage = pageInfo.hasNextPage;
      cursor = pageInfo.endCursor;
    }

    let customersInPeriod = 0;
    let returningCustomers = 0;
    let lifetimeTotal = 0;
    for (const history of customers.values()) {
      if (!history.orderedInPeriod) continue;
      customersInPeriod++;
      lifetimeTotal += history.lifetimeTotal;
      if (history.orderedBeforePeriod) returningCustomers++;
    }

    const returningCustomerRate =
      customersInPeriod > 0
        ? Number(((returningCustomers / customersInPeriod) * 100).toFixed(2))
        : 0;
    const averageCustomerLifetimeValue =
      customersInPeriod > 0
        ? Number((lifetimeTotal / customersInPeriod).toFixed(2))
        : 0;

    return prepareSuccessResponse(
      { returningCustomerRate, averageCustomerLifetimeValue },
      "Customer History Metrics Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Customer History Metrics",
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

export { getCustomerHistoryMetrics, getAverageCustomerLifetimeValue };
