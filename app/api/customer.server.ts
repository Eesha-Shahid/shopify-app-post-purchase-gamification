import {
  prepareFailedResponse,
  prepareSuccessResponse,
} from "app/utils";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { GET_CUSTOMER_ORDER_HISTORY } from "./shopify/query";
import {
  graphqlWithThrottleRetry,
  sleep,
} from "app/utils/shopify-throttle.server";

type CustomerHistory = {
  orderedBeforePeriod: boolean;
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

// Customers looked up per orders search. Each one adds about 30 characters
// (`customer_id:1234567890123 OR `) to the search query, so 50 keeps the
// query to about 1.5 KB.
const CUSTOMERS_PER_HISTORY_QUERY = 50;

/**
 * Returning customer rate and average customer lifetime value for a period.
 *
 * Reads the order history of the period's own customers only. Their IDs come
 * from the period's orders, which callers already have, and their orders are
 * searched 50 customers at a time with `customer_id:` filters, one page after
 * another through the rate-limit-aware client. Memory holds one small summary
 * per period customer, and the number of Admin API calls grows with those
 * customers' orders, not with the shop's whole history.
 *
 * This replaces one or more Admin API calls per customer (merchant dashboard)
 * and a pass over every order the shop ever had (analytics sync).
 *
 * Definitions are unchanged:
 * - customers in period: customers with at least one order created in the period
 * - returning customers: those of them with an order created before the period
 * - lifetime value: each in-period customer's total of `totalPriceSet` over all
 *   of their orders, averaged over the in-period customers
 */
const getCustomerHistoryMetrics = async (
  admin: AdminApiContext,
  periodOrders: { customer?: { id: string } | null }[],
  startDate: string,
) => {
  try {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);

    const customers = new Map<string, CustomerHistory>();
    for (const order of periodOrders) {
      const customerID = order.customer?.id;
      if (customerID && !customers.has(customerID)) {
        customers.set(customerID, {
          orderedBeforePeriod: false,
          lifetimeTotal: 0,
        });
      }
    }

    // Same test-order filter as the rest of the analytics queries.
    const testFilter =
      process.env.NODE_ENV === "production" ? "-test:true" : "test:true";

    const customerIDs = [...customers.keys()];
    let cooldownMs = 0;

    for (let i = 0; i < customerIDs.length; i += CUSTOMERS_PER_HISTORY_QUERY) {
      const customerFilter = customerIDs
        .slice(i, i + CUSTOMERS_PER_HISTORY_QUERY)
        .map((id) => `customer_id:${id.split("/").pop()}`)
        .join(" OR ");
      const query = `(${customerFilter}) AND ${testFilter}`;

      let cursor: string | null = null;
      let hasNextPage = true;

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
          const history = order.customer
            ? customers.get(order.customer.id)
            : undefined;
          if (!history) continue;

          if (new Date(order.createdAt) < start) {
            history.orderedBeforePeriod = true;
          }
          history.lifetimeTotal += Number(order.totalPriceSet.shopMoney.amount);
        }

        hasNextPage = pageInfo.hasNextPage;
        cursor = pageInfo.endCursor;
      }
    }

    // Every customer in the map ordered in the period.
    const customersInPeriod = customers.size;
    let returningCustomers = 0;
    let lifetimeTotal = 0;
    for (const history of customers.values()) {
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

export { getCustomerHistoryMetrics };
