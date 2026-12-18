import { getMonthDateRange } from "app/utils/date";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { HttpError } from "app/utils/error";
import { getAppUsageRecords, getShopDetails } from "./shopify/shopify.server";
import prisma from "app/db.server";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import {
  getRevenueDistribution,
  getAverageOrderValue,
  getOrdersAndPrizes,
  getOrdersList,
  getTotalGamePlays,
  getCustomerHistoryMetrics,
} from "app/api";
import { IShopifyOrder } from "app/definitions/types";

// Metrics that only need the period's own orders: revenue, AOV, game plays
// and credits issued. Shared by the merchant dashboard and the analytics sync.
const getPeriodMetrics = async (
  admin: AdminApiContext,
  shop: string,
  dateRange: { startDate: string; endDate: string },
  // Whether the orders' dates are UTC days, or days in the store's time zone.
  ordersInUTC = false,
) => {
  const [ordersResponse, orderAndPrizeResponse, totalGamePlays] =
    await resolveAll([
      getOrdersList(
        admin,
        dateRange.startDate,
        dateRange.endDate,
        ordersInUTC,
      ),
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

  const [avgOrderValue, revenueDistribution] = await resolveAll([
    getAverageOrderValue(ordersResponse.data),
    getRevenueDistribution(ordersResponse.data, orderAndPrizeResponse.data),
  ]);

  errors = [avgOrderValue.error, revenueDistribution.error].filter(Boolean);
  if (errors.length > 0) throw new Error(errors[0]);

  return {
    orders: ordersResponse.data as IShopifyOrder[],
    additionalRevenue: revenueDistribution.data.gamificationRevenue as number,
    monthlyRevenue: revenueDistribution.data.normalRevenue as number,
    averageOrderValue: avgOrderValue.data as number,
    totalGamePlays: totalGamePlays.data as number,
    totalGameCreditsIssued,
  };
};

const getDashboardMetrics = async (
  admin: AdminApiContext,
  shop: string,
  dateRange: { startDate: string; endDate: string },
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const { orders, ...metrics } = await getPeriodMetrics(
      admin,
      shop,
      dateRange,
    );

    const [customerHistory] = await resolveAll([
      getCustomerHistoryMetrics(admin, orders, dateRange.startDate),
    ]);
    if (customerHistory.error) throw new Error(customerHistory.error);

    return prepareSuccessResponse(
      {
        additionalRevenue: metrics.additionalRevenue,
        monthlyRevenue: metrics.monthlyRevenue,
        averageOrderValue: metrics.averageOrderValue,
        totalGamePlays: metrics.totalGamePlays,
        averageCustomerLifetimeValue:
          customerHistory.data.averageCustomerLifetimeValue,
        totalGameCreditsIssued: metrics.totalGameCreditsIssued,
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

    // Fetch the period's orders, their customers' history and our usage charges
    // one after another, not side by side: the history lookup needs the
    // period's customers, and each one pages through Shopify on the same API
    // rate limit.
    const {
      orders,
      additionalRevenue,
      averageOrderValue,
      monthlyRevenue,
      totalGamePlays,
      totalGameCreditsIssued,
    } = await getPeriodMetrics(admin, shop, dateRange, true);

    const [customerHistory] = await resolveAll([
      getCustomerHistoryMetrics(admin, orders, dateRange.startDate),
    ]);
    const [records] = await resolveAll([getAppUsageRecords(admin, dateRange)]);
    const errors = [customerHistory.error, records.error].filter(Boolean);
    if (errors.length > 0) throw new Error(errors[0]);

    const { returningCustomerRate, averageCustomerLifetimeValue } =
      customerHistory.data;

    const shopxrRevenue = records.data.reduce(
      (total: number, record: { amount: number }) => total + record.amount,
      0,
    );

    // Only a label in the internal admin, so a failed lookup doesn't fail the
    // sync: undefined keeps the name that's already saved.
    const [shopDetails] = await resolveAll([getShopDetails(admin)]);
    const shopName: string | undefined = shopDetails.data?.name;

    const aov = averageOrderValue ?? 0;
    const rcr = returningCustomerRate ?? 0;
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
        shopName,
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
        shopName,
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
