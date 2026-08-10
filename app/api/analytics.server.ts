import { getMonthDateRange } from "app/utils/date";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { HttpError } from "app/utils/error";
import { getAppUsageRecords } from "./shopify/shopify.server";
import prisma from "app/db.server";
import {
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
  // getReturningCustomerRate,
  getTotalGamePlays
} from "app/api";

const getDashboardMetrics = async (
  admin: AdminApiContext,
  shop: string,
  dateRange: { startDate: string; endDate: string },
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    // 1. Fetch orders & prizes
    const [ordersResponse, orderAndPrizeResponse, totalGamePlays] = await resolveAll([
      getOrdersList(admin, dateRange.startDate, dateRange.endDate),
      getOrdersAndPrizes(shop, dateRange.startDate, dateRange.endDate),
      getTotalGamePlays(shop, dateRange.startDate, dateRange.endDate),
    ]);

    let errors = [ordersResponse.error, orderAndPrizeResponse.error, totalGamePlays.error].filter(
      Boolean,
    );
    if (errors.length > 0) throw new Error(errors[0]);

    // 2. Metrics
    const [avgOrderValue] = await resolveAll([
      getAverageOrderValue(ordersResponse.data),
    ]);

    if (avgOrderValue.error) throw new Error(`Active order: ${errors[0]}`);

    const [
      // returningRate, 
      LTV, revenueDistribution
    ] = await resolveAll([
      // getReturningCustomerRate(
      //   admin,
      //   dateRange.startDate,
      //   dateRange.endDate
      // ),
      getAverageCustomerLifetimeValue(admin, ordersResponse.data),
      getRevenueDistribution(ordersResponse.data, orderAndPrizeResponse.data),
    ]);

    errors = [
      // returningRate.error, 
      LTV.error, revenueDistribution.error
    ].filter(
      Boolean,
    );
    if (errors.length > 0) throw new Error(errors[0]);

    // 5. Final response
    return prepareSuccessResponse(
      {
        additionalRevenue: revenueDistribution.data.gamificationRevenue,
        averageOrderValue: avgOrderValue.data,
        // returningCustomerRate: returningRate.data,
        totalGamePlays: totalGamePlays.data,
        averageCustomerLifetimeValue: LTV.data,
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
      getDashboardMetrics(admin, shop, dateRange),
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
