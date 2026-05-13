import {
  getGroupedOrders,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { IShopifyOrder } from "app/definitions/types";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { getOrdersList } from "app/api";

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

const getAverageCustomerValue = async (
  averageOrderValue: number,
  totalOrders: number,
  totalCustomers: number,
) => {
  try {
    const averagePurchaseValue =
      totalCustomers > 0 ? totalOrders / totalCustomers : 0;
    const averageCustomerValue = (
      averageOrderValue * averagePurchaseValue
    ).toFixed(2);
    return prepareSuccessResponse(
      averageCustomerValue,
      "Average Customer Value Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Average Customer Value",
    );
  }
};

const getAverageCustomerLifespan = async (
  groupedOrders: Map<string, Date[]>,
) => {
  try {
    if (!groupedOrders || groupedOrders.size === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    const DAY_MS = 1000 * 60 * 60 * 24;
    let totalLifespanDays = 0;

    for (const dates of groupedOrders.values()) {
      if (dates.length < 2) {
        totalLifespanDays += 1; // Single-order customer = 1 day
        continue;
      }

      const times = dates.map((d) => d.getTime());
      const minTime = Math.min(...times);
      const maxTime = Math.max(...times);

      // Lifespan in days, at least 1 day
      const lifespanDays = Math.max(
        1,
        Math.round((maxTime - minTime) / DAY_MS)
      );
      totalLifespanDays += lifespanDays;
    }

    const averageCustomersLifespan = totalLifespanDays / groupedOrders.size;

    return prepareSuccessResponse(
      +averageCustomersLifespan.toFixed(2),
      "Average Customer Lifespan Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Average Customer Lifespan",
    );
  }
};

const getAverageCustomerLifetimeValue = async (
  orders: IShopifyOrder[],
  averageOrderValue: number,
  dateRange: { startDate: string; endDate: string },
) => {
  try {
    const groupedOrders = getGroupedOrders(orders);
    const customersCount = groupedOrders.size;

    if (customersCount === 0) {
      return prepareSuccessResponse(0, "No customers found");
    }

    const [
      averageCustomerValue, averageCustomerLifespan] = await resolveAll([
      getAverageCustomerValue(averageOrderValue, orders.length, customersCount),
      getAverageCustomerLifespan(groupedOrders),
    ]);
    const error = averageCustomerValue.error ?? averageCustomerLifespan.error;
    if (error) throw new Error(error);

    const DAY_MS = 1000 * 60 * 60 * 24;

    const start = new Date(dateRange.startDate);
    const end = new Date(dateRange.endDate);

    const numberOfDays =
      Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;

    const averageCustomerLifetimeValue = +(
      (averageCustomerValue.data / numberOfDays) * averageCustomerLifespan.data
    ).toFixed(2);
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
