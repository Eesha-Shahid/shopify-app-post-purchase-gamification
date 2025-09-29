import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import {
  getAdditionalRevenue,
  getAverageCustomerLifetimeValue,
  getAverageOrderValue,
  getOrdersAndPrizes,
  getOrdersList,
  getReturningCustomerRate,
} from ".";
import { AdminApiContextWithoutRest } from "node_modules/@shopify/shopify-app-remix/dist/ts/server/clients";

const getDashboardMetrics = async (
  admin: AdminApiContextWithoutRest,
  shop: string,
  activeDateRange: { startDate: string; endDate: string },
  compareDateRange: { startDate: string; endDate: string }
) => {
  try {
    // 1. Fetch orders & prizes for active + compare
    const [
      activeOrdersResponse,
      activeOrderAndPrizeResponse,
      compareOrdersResponse,
      compareOrderAndPrizeResponse,
    ] = await resolveAll([
      getOrdersList(admin, activeDateRange.startDate, activeDateRange.endDate),
      getOrdersAndPrizes(shop, activeDateRange.startDate, activeDateRange.endDate),
      getOrdersList(admin, compareDateRange.startDate, compareDateRange.endDate),
      getOrdersAndPrizes(shop, compareDateRange.startDate, compareDateRange.endDate),
    ]);

    let errors = [
      activeOrdersResponse.error,
      activeOrderAndPrizeResponse.error,
      compareOrdersResponse.error,
      compareOrderAndPrizeResponse.error,
    ].filter(Boolean);
    if (errors.length > 0) throw new Error(errors[0]);

    // 2. Active metrics
    const [activeAvgOrderValue] = await resolveAll([ getAverageOrderValue(activeOrdersResponse.data) ])
    if (activeAvgOrderValue.error) throw new Error(`Active order: ${errors[0]}`);

    const [activeReturningRate, activeLTV, activeAdditionalRevenue] =
      await resolveAll([
        getReturningCustomerRate(
          activeOrdersResponse.data,
          new Date(activeDateRange.startDate),
          new Date(activeDateRange.endDate),
        ),
        getAverageCustomerLifetimeValue(
          activeOrdersResponse.data,
          activeAvgOrderValue.data,
        ),
        getAdditionalRevenue(
          activeOrdersResponse.data,
          activeOrderAndPrizeResponse.data,
        ),
      ]);

    // 3. Compare metrics
    const [compareAvgOrderValue] = await resolveAll([ getAverageOrderValue(compareOrdersResponse.data) ])
    if (compareAvgOrderValue.error) throw new Error(errors[0]);

    const [compareReturningRate, compareLTV, compareAdditionalRevenue] =
      await resolveAll([
        getReturningCustomerRate(
          compareOrdersResponse.data,
          new Date(compareDateRange.startDate),
          new Date(compareDateRange.endDate),
        ),
        getAverageCustomerLifetimeValue(
          compareOrdersResponse.data,
          compareAvgOrderValue.data
        ),
        getAdditionalRevenue(
          compareOrdersResponse.data,
          compareOrderAndPrizeResponse.data,
        ),
      ]);

    errors = [
      activeReturningRate.error,
      activeLTV.error,
      activeAdditionalRevenue.error,
      compareReturningRate.error,
      compareLTV.error,
      compareAdditionalRevenue.error,
    ].filter(Boolean);
    if (errors.length > 0) throw new Error(errors[0]);

    // 4. Utility to calculate % change
    const calcDiff = (active: number, compare: number) => {
      if (!compare) return { percent: 100, change: true };
      const diff = ((active - compare) / compare) * 100;
      return {
        percent: +(Math.abs(diff).toFixed(2)),
        change: diff >= 0,
      };
    };

    // 5. Final response
    return prepareSuccessResponse(
      {
        additionalRevenue: {
          value: activeAdditionalRevenue.data,
          difference: calcDiff(activeAdditionalRevenue.data, compareAdditionalRevenue.data)
        },
        averageOrderValue: {
          value: activeAvgOrderValue.data,
          difference: calcDiff(activeAvgOrderValue.data, compareAvgOrderValue.data)
        },
        returningCustomerRate: {
          value: activeReturningRate.data,
          difference: calcDiff(activeReturningRate.data, compareReturningRate.data)
        },
        averageCustomerLifetimeValue: {
          value: activeLTV.data,
          difference: calcDiff(activeLTV.data, compareLTV.data)
        },
      },
      "Dashboard Metrics Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Dashboard Metrics");
  }
};

export { getDashboardMetrics };
