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
  getTotalGamePlays,
  getReturningCustomerRate,
} from "app/api";

const getDashboardMetrics = async (
  admin: AdminApiContext,
  shop: string,
  dateRange: { startDate: string; endDate: string },
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    // 1. Fetch orders & prizes
    const [ordersResponse, orderAndPrizeResponse, totalGamePlays] =
      await resolveAll([
        getOrdersList(admin, dateRange.startDate, dateRange.endDate),
        getOrdersAndPrizes(shop, dateRange.startDate, dateRange.endDate),
        getTotalGamePlays(shop, dateRange.startDate, dateRange.endDate),
      ]);

    let errors = [
      ordersResponse.error,
      orderAndPrizeResponse.error,
      totalGamePlays.error,
    ].filter(Boolean);
    if (errors.length > 0) throw new Error(errors[0]);

    const totalGameCreditsIssued = (
      orderAndPrizeResponse.data as { originalCredit: number }[]
    ).reduce((sum, o) => sum + (o.originalCredit ?? 0), 0);

    // 2. Metrics
    const [avgOrderValue, LTV, revenueDistribution] = await resolveAll([
      getAverageOrderValue(ordersResponse.data),
      getAverageCustomerLifetimeValue(admin, ordersResponse.data),
      getRevenueDistribution(ordersResponse.data, orderAndPrizeResponse.data),
    ]);

    errors = [avgOrderValue.error, LTV.error, revenueDistribution.error].filter(Boolean);
    if (errors.length > 0) throw new Error(errors[0]);

    // 5. Final response
    return prepareSuccessResponse(
      {
        additionalRevenue: revenueDistribution.data.gamificationRevenue,
        monthlyRevenue: revenueDistribution.data.normalRevenue,
        averageOrderValue: avgOrderValue.data,
        totalGamePlays: totalGamePlays.data,
        averageCustomerLifetimeValue: LTV.data,
        totalGameCreditsIssued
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

    const { startDate, endDate: monthEndDate } = getMonthDateRange(year, month);

    // Cap the end date at "today" so mid-month runs compute
    // month-to-date figures instead of querying past today.
    const today = new Date().toISOString().slice(0, 10);
    const endDate = today < monthEndDate ? today : monthEndDate;

    const dateRange = { startDate, endDate };

    const [metrics, returningRate, records] = await resolveAll([
      getDashboardMetrics(admin, shop, dateRange),
      getReturningCustomerRate(admin, dateRange.startDate, dateRange.endDate),
      getAppUsageRecords(admin, dateRange),
    ]);
    const errors = [metrics.error, returningRate.error, records.error].filter(
      Boolean,
    );
    if (errors.length > 0) throw new Error(errors[0]);

    const {
      additionalRevenue,
      averageOrderValue,
      averageCustomerLifetimeValue,
      monthlyRevenue,
      totalGamePlays,          
      totalGameCreditsIssued,
    } = metrics.data;

    const shopxrRevenue = records.data.reduce(
      (total: number, record: { amount: number }) => total + record.amount,
      0,
    );

    const aov = averageOrderValue ?? 0;
    const rcr = returningRate.data ?? 0;
    const averageClv = averageCustomerLifetimeValue ?? 0;
    const additionalRev = additionalRevenue ?? 0;
    const monthlyRev = monthlyRevenue ?? 0;
    const gamePlayed = totalGamePlays ?? 0;
    const gameCreditsIssued = totalGameCreditsIssued ?? 0;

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
        totalGamePlayed: gamePlayed,
        totalGameCreditsIssued: gameCreditsIssued,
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
        totalGamePlayed: gamePlayed,
        totalGameCreditsIssued: gameCreditsIssued,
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

export { getDashboardMetrics, insertShopAnalytics  };
