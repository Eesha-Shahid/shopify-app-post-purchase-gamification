import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { graphqlWithThrottleRetry } from "app/utils/shopify-throttle.server";
import { COUNT_ORDERS, GET_ORDER_TOTALS } from "./shopify/query";

const PAGE_SIZE = 250;
// More than this takes too long to read while someone waits for the page.
const MAX_ORDERS = 10_000;
// Reading a busy store's orders one page after another is too slow, so the
// period is split into parts that are read side by side. A page costs little of
// the shop's API allowance (13 points of at least 2,000).
const MAX_PARTS = 10;

export type AovGranularity = "hour" | "day" | "month";

export type ShopAov =
  | {
      status: "ok";
      // In `currency`, the store's own. Null when there were no orders.
      averageOrderValue: number | null;
      currency: string;
      // Only the hours, days or months that had orders.
      points: { bucket: string; averageOrderValue: number }[];
    }
  | { status: "too_many_orders" };

type AovParams = {
  from: Date;
  to: Date; // not included
  granularity: AovGranularity;
  timezone: string; // for the buckets
};

type OrderTotal = {
  createdAt: string;
  originalTotalPriceSet: { shopMoney: { amount: string } };
};
type OrderTotalsPage = {
  orders: {
    nodes: OrderTotal[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
};

// The quotes matter: without them Shopify ignores the time (see GET_ORDERS_LIST).
// Test orders are left out, as in the analytics sync.
const ordersBetween = (from: number, to: number) =>
  `created_at:>='${new Date(from).toISOString()}' AND created_at:<'${new Date(to).toISOString()}' AND -test:true`;

const getOrderTotals = async (admin: AdminApiContext, query: string) => {
  const orders: OrderTotal[] = [];
  let after: string | null = null;
  do {
    const { data }: { data: OrderTotalsPage } =
      await graphqlWithThrottleRetry<OrderTotalsPage>(admin, GET_ORDER_TOTALS, {
        query,
        first: PAGE_SIZE,
        after,
      });
    orders.push(...data.orders.nodes);
    after = data.orders.pageInfo.hasNextPage
      ? data.orders.pageInfo.endCursor
      : null;
  } while (after);
  return orders;
};

// The start of the order's hour, day or month in the time zone, as
// "YYYY-MM-DDTHH".
const toBucket = (
  createdAt: string,
  granularity: AovGranularity,
  timeZone: string,
) => {
  const local = new Date(createdAt).toLocaleString("sv-SE", { timeZone }); // "2026-12-01 05:00:00"
  if (granularity === "hour") return local.slice(0, 13).replace(" ", "T");
  return granularity === "day"
    ? `${local.slice(0, 10)}T00`
    : `${local.slice(0, 7)}-01T00`;
};

// The average total of the store's orders as they were placed, including tax and
// shipping. The analytics sync works it out the same way (getAverageOrderValue).
export const getShopAov = async (
  admin: AdminApiContext,
  { from, to, granularity, timezone }: AovParams,
): Promise<ShopAov> => {
  const start = from.getTime();
  const end = to.getTime();

  const {
    data: { shop, ordersCount },
  } = await graphqlWithThrottleRetry<{
    shop: { currencyCode: string };
    ordersCount: { count: number; precision: "EXACT" | "AT_LEAST" };
  }>(admin, COUNT_ORDERS, {
    query: ordersBetween(start, end),
    limit: MAX_ORDERS,
  });
  if (ordersCount.precision !== "EXACT") return { status: "too_many_orders" };

  const parts = Math.min(Math.ceil(ordersCount.count / PAGE_SIZE), MAX_PARTS);
  // Whole seconds, which is how precisely Shopify stores order times.
  const edge = (i: number) =>
    i === parts
      ? end
      : Math.floor((start + ((end - start) * i) / parts) / 1000) * 1000;
  const orders = (
    await Promise.all(
      Array.from({ length: parts }, (_, i) =>
        getOrderTotals(admin, ordersBetween(i === 0 ? start : edge(i), edge(i + 1))),
      ),
    )
  ).flat();

  const all = { sum: 0, count: 0 };
  const buckets = new Map<string, { sum: number; count: number }>();
  for (const order of orders) {
    const amount = Number(order.originalTotalPriceSet.shopMoney.amount);
    const key = toBucket(order.createdAt, granularity, timezone);
    const bucket = buckets.get(key) ?? { sum: 0, count: 0 };
    buckets.set(key, bucket);
    for (const total of [all, bucket]) {
      total.sum += amount;
      total.count += 1;
    }
  }

  return {
    status: "ok",
    averageOrderValue: all.count ? all.sum / all.count : null,
    currency: shop.currencyCode,
    points: [...buckets].map(([bucket, { sum, count }]) => ({
      bucket,
      averageOrderValue: sum / count,
    })),
  };
};
