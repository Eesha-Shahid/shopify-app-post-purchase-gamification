import { HttpResponseError, InvalidJwtError } from "@shopify/shopify-api";
import { SessionNotFoundError } from "@shopify/shopify-app-react-router/server";
import { insertShopAnalytics } from "app/api/analytics.server";
import prisma from "app/db.server";
import { unauthenticated } from "app/shopify.server";
import { resolveAll } from "app/utils";
import { failedCronLog, startCronLog, successCronLog } from "app/utils/cron";
import { error, log } from "app/utils/logger";

// The internal admin dashboard reads CronLog rows with this job name to show
// sync progress, so keep it stable.
export const SYNC_SHOP_ANALYTICS = "SYNC_SHOP_ANALYTICS";

export type ShopAnalyticsSyncResult =
  | { shop: string; success: true }
  | { shop: string; success: false; error: string };

// Computes and stores one shop's ShopAnalytics row for a month, recording the
// run in CronLog (RUNNING -> SUCCESS/FAILED). Never throws: a failure is
// recorded and returned, so one broken shop doesn't stop the others.
export const syncShopAnalytics = async (
  shop: string,
  year: number,
  month: number,
): Promise<ShopAnalyticsSyncResult> => {
  const ctx = `analytics-sync:${shop}`;
  const cronLog = await startCronLog(SYNC_SHOP_ANALYTICS, year, month, shop);

  try {
    const { admin } = await unauthenticated.admin(shop);
    const [metrics] = await resolveAll([
      insertShopAnalytics(admin, shop, year, month),
    ]);
    if (metrics.error) throw new Error(metrics.error);

    await successCronLog(cronLog.id, "Shop analytics synced successfully");
    log(ctx, "Shop analytics synced", { year, month });
    return { shop, success: true };
  } catch (err) {
    const errMsg = await describeError(err);
    await failedCronLog(cronLog.id, errMsg);
    error(ctx, errMsg, "Failed to sync analytics");
    return { shop, success: false, error: errMsg };
  }
};

// Starts CronLog.error when the app can't reach the shop at all (uninstalled,
// store closed or frozen), as opposed to a fault in the sync itself.
export const UNREACHABLE_ERROR_PREFIX = "Shop unreachable: ";

// Admin API statuses that mean the shop itself can't be used: 401 revoked
// token, 402 frozen/unpaid store, 403 no access, 404 store gone, 423 locked.
const UNREACHABLE_STATUS = /Received an error response \((401|402|403|404|423) [^)]*\)/;

export const describeError = async (err: unknown) => {
  if (err instanceof SessionNotFoundError) {
    return `${UNREACHABLE_ERROR_PREFIX}no offline session (app not installed)`;
  }
  if (
    err instanceof InvalidJwtError ||
    (err instanceof HttpResponseError && err.response.code === 400)
  ) {
    return `${UNREACHABLE_ERROR_PREFIX}offline token was rejected when refreshing (${err.message})`;
  }
  // unauthenticated.admin() throws a Response, not an Error. The library
  // turns a failed offline-token refresh into an empty 500, which almost
  // always means the refresh token was revoked: the app was uninstalled or
  // the store closed without our uninstall webhook running.
  if (err instanceof Response) {
    let body: string;
    try {
      body = await err.text();
    } catch {
      body = "(could not read response body)";
    }
    if (err.status === 500 && !body) {
      return `${UNREACHABLE_ERROR_PREFIX}offline token expired and could not be refreshed (app likely uninstalled or store closed)`;
    }
    return `HTTP ${err.status} ${err.statusText}: ${body}`;
  }
  const message = err instanceof Error ? err.message : String(err);
  const status = message.match(UNREACHABLE_STATUS);
  return status ? `${UNREACHABLE_ERROR_PREFIX}${status[0]} from Shopify` : message;
};

// Also matches errors recorded before UNREACHABLE_ERROR_PREFIX existed.
const isUnreachableError = (error: string | null) =>
  !!error &&
  (error.startsWith(UNREACHABLE_ERROR_PREFIX) ||
    error === "HTTP 500 Internal Server Error: " ||
    UNREACHABLE_STATUS.test(error));

// A shop is skipped after this many unreachable failures in a row...
const UNREACHABLE_FAILURES_TO_SKIP = 2;
// ...counted over this window. Once its failures age out the shop is tried
// again, so a store that comes back (an unfrozen store, a reinstall) recovers
// within a week without anyone deleting rows.
const UNREACHABLE_RETRY_DAYS = 7;

export type ShopsToSync = {
  toSync: string[];
  skipped: { shop: string; reason: string }[];
};

// Every shop with a stored session, minus those that keep failing because
// the app can't reach them.
export const selectShopsToSync = async (): Promise<ShopsToSync> => {
  const sessions = await prisma.session.findMany({
    select: { shop: true },
    distinct: ["shop"],
  });
  const shops = sessions.map(({ shop }) => shop);
  if (shops.length === 0) return { toSync: [], skipped: [] };

  const since = new Date(Date.now() - UNREACHABLE_RETRY_DAYS * 24 * 60 * 60 * 1000);
  const recent = await prisma.cronLog.findMany({
    where: {
      jobName: SYNC_SHOP_ANALYTICS,
      shop: { in: shops },
      status: { in: ["SUCCESS", "FAILED"] },
      startedAt: { gte: since },
    },
    orderBy: { startedAt: "desc" },
    select: { shop: true, status: true, error: true },
  });

  const latestByShop = new Map<string, typeof recent>();
  for (const row of recent) {
    if (!row.shop) continue;
    const rows = latestByShop.get(row.shop) ?? [];
    if (rows.length < UNREACHABLE_FAILURES_TO_SKIP) rows.push(row);
    latestByShop.set(row.shop, rows);
  }

  const result: ShopsToSync = { toSync: [], skipped: [] };
  for (const shop of shops) {
    const latest = latestByShop.get(shop) ?? [];
    const unreachable =
      latest.length === UNREACHABLE_FAILURES_TO_SKIP &&
      latest.every((row) => row.status === "FAILED" && isUnreachableError(row.error));
    if (unreachable) {
      result.skipped.push({
        shop,
        reason: `Skipped: last ${UNREACHABLE_FAILURES_TO_SKIP} syncs could not reach the shop (${latest[0].error}); retried once these are over ${UNREACHABLE_RETRY_DAYS} days old`,
      });
    } else {
      result.toSync.push(shop);
    }
  }
  return result;
};

// Skipped shops still get a CronLog row so the admin dashboard, which waits
// for one finished row per shop, knows the sync is done. SKIPPED counts as
// finished but not as failed there.
export const recordSkippedShops = async (
  skipped: ShopsToSync["skipped"],
  year: number,
  month: number,
) => {
  if (skipped.length === 0) return;
  const now = new Date();
  await prisma.cronLog.createMany({
    data: skipped.map(({ shop, reason }) => ({
      jobName: SYNC_SHOP_ANALYTICS,
      shop,
      year,
      month,
      status: "SKIPPED",
      message: reason,
      startedAt: now,
      finishedAt: now,
    })),
  });
};
