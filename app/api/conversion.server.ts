import { GraphqlQueryError } from "@shopify/shopify-api";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { graphqlWithThrottleRetry } from "app/utils/shopify-throttle.server";
import {
  GET_GRANTED_SCOPES,
  GET_STORE_REPORTS,
} from "./shopify/query";

const REPORTS_SCOPE = "read_reports";

export type ConversionGranularity = "hour" | "day" | "month";

export type StoreConversion =
  | {
      status: "ok";
      // Null when the store had no visits.
      conversionRate: number | null;
      sessions: number;
      // In `currency`, the store's own. Null when there were no orders.
      averageOrderValue: number | null;
      currency: string;
      points: {
        bucket: string;
        sessions: number;
        conversionRate: number | null;
        averageOrderValue: number | null;
      }[];
    }
  // The merchant hasn't granted read_reports yet.
  | { status: "needs_permission" }
  // Shopify hasn't approved the app for Level 2 protected customer data, which
  // shopifyqlQuery requires even though we only read totals.
  | { status: "needs_approval" };

type ConversionParams = {
  // "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM:SS" in `timezone`, both included.
  since: string;
  until: string;
  granularity: ConversionGranularity;
  timezone: string;
};

type ReportRow = Record<string, string | number | null>;
type Report = {
  tableData: { rows: ReportRow[] } | null;
  parseErrors: string[];
} | null;
type ReportsResponse = {
  shop: { currencyCode: string };
  sessions: Report;
  sales: Report;
};

const rowsOf = (report: Report) => {
  if (!report?.tableData) {
    throw new Error(
      `ShopifyQL query failed: ${report?.parseErrors?.join("; ") || "no data returned"}`,
    );
  }
  return report.tableData.rows;
};

const money = (value: ReportRow[string] | undefined) =>
  value == null ? null : Number(value);

const rate = (completed: number, sessions: number) =>
  sessions > 0 ? (completed / sessions) * 100 : null;

export const isReportDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?$/.test(value) &&
  !isNaN(Date.parse(value));

export const isTimeZone = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^[A-Za-z0-9_+\-/]+$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

// These end up inside the ShopifyQL text, which has no variables.
const assertSafe = ({ since, until, granularity, timezone }: ConversionParams) => {
  if (
    !isReportDate(since) ||
    !isReportDate(until) ||
    !["hour", "day", "month"].includes(granularity) ||
    !isTimeZone(timezone)
  ) {
    throw new Error("Invalid conversion report parameters");
  }
};

const isAccessDenied = (error: unknown) =>
  error instanceof GraphqlQueryError &&
  (error.body?.errors?.graphQLErrors ?? []).some(
    (e: { message?: string; extensions?: { code?: string } }) =>
      e.extensions?.code === "ACCESS_DENIED" ||
      /not approved|access denied/i.test(e.message ?? ""),
  );

// The row's day or hour as "YYYY-MM-DDTHH" in the report's time zone. Shopify
// gives days and months as local dates, but hours as UTC times.
const toBucket = (value: string, timeZone: string) =>
  value.includes("T")
    ? new Date(value)
        .toLocaleString("sv-SE", { timeZone }) // "2026-12-01 05:00:00"
        .slice(0, 13)
        .replace(" ", "T")
    : `${value}T00`;

// From Shopify's own reports: the share of store visits that ended in a
// completed checkout, and the average order value across all sales channels.
// Bots are left out of the visits, so the conversion rate can differ slightly
// from a Shopify report that includes them.
export const getStoreConversion = async (
  admin: AdminApiContext,
  params: ConversionParams,
): Promise<StoreConversion> => {
  assertSafe(params);
  const { since, until, granularity, timezone } = params;
  const period = `SINCE ${since} UNTIL ${until} ORDER BY ${granularity} ASC`;

  let response: ReportsResponse;
  try {
    ({ data: response } = await graphqlWithThrottleRetry<ReportsResponse>(
      admin,
      GET_STORE_REPORTS,
      {
        sessions: [
          "FROM sessions",
          "SHOW sessions, sessions_that_completed_checkout",
          "WHERE human_or_bot_session = 'human'",
          `TIMESERIES ${granularity}`,
          `WITH TIMEZONE '${timezone}'`,
          period,
        ].join(" "),
        // An average can't be added up from the days, so ask for the total too.
        sales: [
          "FROM sales",
          "SHOW average_order_value",
          `TIMESERIES ${granularity}`,
          `WITH TOTALS, TIMEZONE '${timezone}'`,
          period,
        ].join(" "),
      },
    ));
  } catch (error) {
    if (!isAccessDenied(error)) throw error;
    // Shopify gives the same error for both, so check which one is missing.
    const { data } = await graphqlWithThrottleRetry<{
      currentAppInstallation: { accessScopes: { handle: string }[] };
    }>(admin, GET_GRANTED_SCOPES, {});
    const granted = data.currentAppInstallation.accessScopes.some(
      ({ handle }) => handle === REPORTS_SCOPE,
    );
    return { status: granted ? "needs_approval" : "needs_permission" };
  }

  const sales = rowsOf(response.sales);
  const orderValues = new Map(
    sales.map((row) => [
      toBucket(String(row[granularity]), timezone),
      money(row.average_order_value),
    ]),
  );

  let sessions = 0;
  let completed = 0;
  const points = rowsOf(response.sessions).map((row) => {
    const rowSessions = Number(row.sessions ?? 0);
    const rowCompleted = Number(row.sessions_that_completed_checkout ?? 0);
    sessions += rowSessions;
    completed += rowCompleted;
    const bucket = toBucket(String(row[granularity]), timezone);
    return {
      bucket,
      sessions: rowSessions,
      conversionRate: rate(rowCompleted, rowSessions),
      averageOrderValue: orderValues.get(bucket) ?? null,
    };
  });

  return {
    status: "ok",
    conversionRate: rate(completed, sessions),
    sessions,
    averageOrderValue: money(sales[0]?.average_order_value__totals),
    currency: response.shop.currencyCode,
    points,
  };
};
