import { insertShopAnalytics } from "app/api/analytics.server";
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

const describeError = async (err: unknown) => {
  // unauthenticated.admin() throws a Response, not an Error, when the shop has
  // no valid offline session (uninstalled, revoked, never installed).
  if (err instanceof Response) {
    let body: string;
    try {
      body = await err.text();
    } catch {
      body = "(could not read response body)";
    }
    return `HTTP ${err.status} ${err.statusText}: ${body}`;
  }
  return err instanceof Error ? err.message : String(err);
};
