import {
  getMonthDateRange,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import {
  getRevenueDistribution,
  getAverageCustomerLifetimeValue,
  getAverageOrderValue,
  getOrdersAndPrizes,
  getOrdersList,
  getReturningCustomerRate,
} from ".";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { HttpError } from "app/utils/error";
import { getAppUsageRecords } from "./shopify/shopify.server";
import prisma from "app/db.server";

const getDashboardMetrics = async (
  admin: AdminApiContext,
  shop: string,
  activeDateRange: { startDate: string; endDate: string },
  compareDateRange: { startDate: string; endDate: string },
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
      getOrdersAndPrizes(
        shop,
        activeDateRange.startDate,
        activeDateRange.endDate,
      ),
      getOrdersList(
        admin,
        compareDateRange.startDate,
        compareDateRange.endDate,
      ),
      getOrdersAndPrizes(
        shop,
        compareDateRange.startDate,
        compareDateRange.endDate,
      ),
    ]);

    let errors = [
      activeOrdersResponse.error,
      activeOrderAndPrizeResponse.error,
      compareOrdersResponse.error,
      compareOrderAndPrizeResponse.error,
    ].filter(Boolean);
    if (errors.length > 0) throw new Error(errors[0]);

    // 2. Active metrics
    const [activeAvgOrderValue] = await resolveAll([
      getAverageOrderValue(activeOrdersResponse.data),
    ]);
    if (activeAvgOrderValue.error)
      throw new Error(`Active order: ${errors[0]}`);

    const [activeReturningRate, activeLTV, activeRevenueDistribution] =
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
        getRevenueDistribution(
          activeOrdersResponse.data,
          activeOrderAndPrizeResponse.data,
        ),
      ]);

    // 3. Compare metrics
    const [compareAvgOrderValue] = await resolveAll([
      getAverageOrderValue(compareOrdersResponse.data),
    ]);
    if (compareAvgOrderValue.error) throw new Error(errors[0]);

    const [compareReturningRate, compareLTV, compareRevenueDistribution] =
      await resolveAll([
        getReturningCustomerRate(
          compareOrdersResponse.data,
          new Date(compareDateRange.startDate),
          new Date(compareDateRange.endDate),
        ),
        getAverageCustomerLifetimeValue(
          compareOrdersResponse.data,
          compareAvgOrderValue.data,
        ),
        getRevenueDistribution(
          compareOrdersResponse.data,
          compareOrderAndPrizeResponse.data,
        ),
      ]);

    errors = [
      activeReturningRate.error,
      activeLTV.error,
      activeRevenueDistribution.error,
      compareReturningRate.error,
      compareLTV.error,
      compareRevenueDistribution.error,
    ].filter(Boolean);
    if (errors.length > 0) throw new Error(errors[0]);

    // 4. Utility to calculate % change
    const calcDiff = (active: number, compare: number) => {
      if (!compare) return { percent: 100, change: true };
      const diff = ((active - compare) / compare) * 100;
      return {
        percent: +Math.abs(diff).toFixed(2),
        change: diff >= 0,
      };
    };

    // 5. Final response
    return prepareSuccessResponse(
      {
        additionalRevenue: {
          value: activeRevenueDistribution.data.gamificationRevenue,
          difference: calcDiff(
            activeRevenueDistribution.data.gamificationRevenue,
            compareRevenueDistribution.data.gamificationRevenue,
          ),
        },
        averageOrderValue: {
          value: activeAvgOrderValue.data,
          difference: calcDiff(
            activeAvgOrderValue.data,
            compareAvgOrderValue.data,
          ),
        },
        returningCustomerRate: {
          value: activeReturningRate.data,
          difference: calcDiff(
            activeReturningRate.data,
            compareReturningRate.data,
          ),
        },
        averageCustomerLifetimeValue: {
          value: activeLTV.data,
          difference: calcDiff(activeLTV.data, compareLTV.data),
        },
      },
      "Dashboard Metrics Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Dashboard Metrics");
  }
};

const getShopMetrics = async (
  admin: AdminApiContext,
  shop: string,
  dateRange: { startDate: string; endDate: string },
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    // 1. Fetch orders & prizes
    const [ordersResponse, orderAndPrizeResponse] = await resolveAll([
      getOrdersList(admin, dateRange.startDate, dateRange.endDate),
      getOrdersAndPrizes(shop, dateRange.startDate, dateRange.endDate),
    ]);

    let errors = [ordersResponse.error, orderAndPrizeResponse.error].filter(
      Boolean,
    );
    if (errors.length > 0) throw new Error(errors[0]);

    // 2. Metrics
    const [activeAvgOrderValue] = await resolveAll([
      getAverageOrderValue(ordersResponse.data),
    ]);
    if (activeAvgOrderValue.error)
      throw new Error(`Active order: ${errors[0]}`);

    const [returningRate, LTV, revenueDistribution] = await resolveAll([
      getReturningCustomerRate(
        ordersResponse.data,
        new Date(dateRange.startDate),
        new Date(dateRange.endDate),
      ),
      getAverageCustomerLifetimeValue(
        ordersResponse.data,
        activeAvgOrderValue.data,
      ),
      getRevenueDistribution(ordersResponse.data, orderAndPrizeResponse.data),
    ]);

    errors = [returningRate.error, LTV.error, revenueDistribution.error].filter(
      Boolean,
    );
    if (errors.length > 0) throw new Error(errors[0]);

    // 4. Final response
    return prepareSuccessResponse(
      {
        additionalRevenue: revenueDistribution.data.gamificationRevenue,
        averageOrderValue: activeAvgOrderValue.data,
        returningCustomerRate: returningRate.data,
        averageCustomerLifetimeValue: LTV.data,
        monthlyRevenue: revenueDistribution.data.normalRevenue,
      },
      "Dashboard Metrics Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Dashboard Metrics");
  }
};

const insertShopAnalytics = async (
  admin: AdminApiContext,
  shop: string,
  year: number,
  month: number,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const dateRange = getMonthDateRange(year, month);

    const [metrics, records] = await resolveAll([
      getShopMetrics(admin, shop, dateRange),
      getAppUsageRecords(admin, dateRange),
    ]);
    if (metrics.error) throw new Error(metrics.error);
    if (records.error) throw new Error(records.error);

    const {
      additionalRevenue,
      averageOrderValue,
      returningCustomerRate,
      averageCustomerLifetimeValue,
      monthlyRevenue,
    } = metrics.data;

    const shopxrRevenue = records.data.reduce(
      (total: number, record: { amount: number }) => total + record.amount,
      0,
    );

    const aov = averageOrderValue ?? 0;
    const rcr = returningCustomerRate ?? 0;
    const averageClv = averageCustomerLifetimeValue ?? 0;
    const additionalRev = additionalRevenue ?? 0;
    const monthlyRev = monthlyRevenue ?? 0;

    const shopAnalytics = await prisma.shopAnalytics.upsert({
      where: {
        shop_year_month: {
          shop,
          year,
          month,
        },
      },
      update: {
        aov,
        rcr,
        averageClv,
        additionalRevenue: additionalRev,
        shopxrRevenue,
        monthlyRevenue: monthlyRev,
      },
      create: {
        shop,
        year,
        month,
        aov,
        rcr,
        averageClv,
        additionalRevenue: additionalRev,
        shopxrRevenue,
        monthlyRevenue: monthlyRev,
      },
    });

    return prepareSuccessResponse(
      shopAnalytics,
      "Shop Analytics Inserted Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      `Failed to Insert Shop Analytics for shop ${shop}`,
    );
  }
};

export { getDashboardMetrics, insertShopAnalytics };
