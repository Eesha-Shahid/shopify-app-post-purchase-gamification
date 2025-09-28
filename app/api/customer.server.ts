import { getGroupedOrders, prepareFailedResponse, prepareSuccessResponse, resolveAll } from "app/utils";
import { IShopifyOrder } from "app/definitions/types";

const getReturningCustomerRate = async (
  orders: IShopifyOrder[],
  startDate: Date,
  endDate: Date,
) => {
  try {
    const groupedOrders = getGroupedOrders(orders);
    const ordersCount = groupedOrders.size;

    if (ordersCount === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    let returningCustomers = 0;
    // Calculate returning customers
    for (const orders of groupedOrders.values()) {
      // Orders within the period
      const periodOrders = orders.filter(
        (d: Date) => d >= startDate && d <= endDate,
      );

      if (periodOrders.length > 0) {

        // Did this customer have an order before the period?
        const hadBefore = orders.some((d: Date) => d < startDate);
        if (hadBefore) {
          returningCustomers++;
        }
      }
    }

    const returningCustomerRate =
      ordersCount > 0 && returningCustomers > 0
        ? ((returningCustomers / ordersCount) * 100).toFixed(2)
        : 0;

    return prepareSuccessResponse(
      returningCustomerRate,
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
  orderLength: number,
  customerLength: number,
) => {
  try {
    const averagePurchaseValue = parseFloat(
      (orderLength / customerLength).toFixed(2),
    );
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

const getAverageCustomerLifespan = async(
  groupedOrders: Map<string, Date[]>
) => {
  try {
    const ordersCount = groupedOrders.size;
    if (!groupedOrders || ordersCount === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    const DAY_MS = 1000 * 60 * 60 * 24;
    let totalLifespanDays = 0;

    for (const dates of groupedOrders.values()) {
      if (dates.length < 2) continue; // need at least 2 orders

      let minTime = Infinity;
      let maxTime = -Infinity;

      for (const d of dates) {
        const t = d.getTime();
        if (t < minTime) minTime = t;
        if (t > maxTime) maxTime = t;
      }

      totalLifespanDays += (maxTime - minTime) / DAY_MS;
    }

    const averageCustomersLifespans = ordersCount > 0 
      ? +(totalLifespanDays / ordersCount).toFixed(2)
      : 0;

    return prepareSuccessResponse(
      averageCustomersLifespans,
      "Average Customer Lifespan Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Average Customer Lifespan");
  }
}

const getAverageCustomerLifetimeValue = async(
  orders: IShopifyOrder[],
  averageOrderValue: number,
) => {
  try {
    const groupedOrders = getGroupedOrders(orders);
    const ordersCount = groupedOrders.size;

    if (ordersCount === 0) {
      return prepareSuccessResponse(0, "No orders found");
    }

    let error: string | null;
    const [averageCustomerValue, averageCustomerLifespan] = await resolveAll([
      getAverageCustomerValue(
        averageOrderValue,
        orders.length,
        ordersCount,
      ),
      getAverageCustomerLifespan(
        groupedOrders,
      )
    ])
    error = averageCustomerValue.error ?? averageCustomerLifespan.error;
    if (error) throw new Error(error);

    const averageCustomerLifetimeValue = +(averageCustomerValue.data * averageCustomerLifespan.data).toFixed(2)
    return prepareSuccessResponse(
      averageCustomerLifetimeValue,
      "Average Customer Lifetime Value Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Average Customer Lifetime Value");
  }
}

export {
  getReturningCustomerRate,
  getAverageCustomerLifetimeValue
}