import { GraphqlQueryError } from "@shopify/shopify-api";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { graphqlWithThrottleRetry } from "app/utils/shopify-throttle.server";
import {
  GET_GRANTED_SCOPES,
  SHOPIFYQL_QUERY,
} from "./shopify/query";

export const REPORTS_SCOPE = "read_reports";

export type ConversionGranularity = "hour" | "day" | "month";

export type StoreConversion =
  | {
      status: "ok";
      // Null when the store had no visits.
      conversionRate: number | null;
      sessions: number;
      points: { bucket: string; sessions: number; conversionRate: number | null }[];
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

type ShopifyqlResponse = {
  shopifyqlQuery: {
    tableData: { rows: Record<string, string | number | null>[] } | null;
    parseErrors: string[];
  } | null;
};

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

// The share of store visits that ended in a completed checkout, from Shopify's
// own reports. Bots are left out, so it can differ slightly from a Shopify
// report that includes them.
export const getStoreConversion = async (
  admin: AdminApiContext,
  params: ConversionParams,
): Promise<StoreConversion> => {
  assertSafe(params);
  const { since, until, granularity, timezone } = params;

  let response: ShopifyqlResponse;
  try {
    ({ data: response } = await graphqlWithThrottleRetry<ShopifyqlResponse>(
      admin,
      SHOPIFYQL_QUERY,
      {
        query: [
          "FROM sessions",
          "SHOW sessions, sessions_that_completed_checkout",
          "WHERE human_or_bot_session = 'human'",
          `TIMESERIES ${granularity}`,
          `WITH TIMEZONE '${timezone}'`,
          `SINCE ${since} UNTIL ${until}`,
          `ORDER BY ${granularity} ASC`,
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

  const { tableData, parseErrors = [] } = response.shopifyqlQuery ?? {};
  if (!tableData) {
    throw new Error(
      `ShopifyQL query failed: ${parseErrors.join("; ") || "no data returned"}`,
    );
  }

  let sessions = 0;
  let completed = 0;
  const points = tableData.rows.map((row) => {
    const rowSessions = Number(row.sessions ?? 0);
    const rowCompleted = Number(row.sessions_that_completed_checkout ?? 0);
    sessions += rowSessions;
    completed += rowCompleted;
    return {
      bucket: toBucket(String(row[granularity]), timezone),
      sessions: rowSessions,
      conversionRate: rate(rowCompleted, rowSessions),
    };
  });

  return {
    status: "ok",
    conversionRate: rate(completed, sessions),
    sessions,
    points,
  };
};
