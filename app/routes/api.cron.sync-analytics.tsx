import { LoaderFunctionArgs } from "react-router";
import prisma from "app/db.server";
import { insertShopAnalytics } from "app/api/analytics.server";
import { unauthenticated } from "app/shopify.server";
import {
  authenticateCron,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { failedCronLog, startCronLog, successCronLog } from "app/utils/cron";
import { error, log } from "app/utils/logger";

export const action = async ({ request }: LoaderFunctionArgs) => {
  const [authenticate] = await resolveAll([authenticateCron(request)]);
  if (authenticate.error) throw new Error(authenticate.error);
  
  const { year, month } = await request.json();
  const shops = await prisma.session.findMany({
    select: {
      id: true,
      shop: true,
      accessToken: true,
    },
  });
  
  const results = [];
  for (const shop of shops) {
    const ctx = `cron/sync-analytics.ts:${shop.shop}`;
    const cronLog = await startCronLog(
      "SYNC_SHOP_ANALYTICS",
      year,
      month,
      shop.shop,
    );
    try {
      const { admin } = await unauthenticated.admin(shop.shop);
      const [metrics] = await resolveAll([
        insertShopAnalytics(admin, shop.shop, year, month),
      ]);
      if (metrics.error) {
        await failedCronLog(cronLog.id, metrics.error);
        results.push({ shop: shop.shop, success: false, error: metrics.error });
        error(ctx, metrics.error, "Failed to sync analytics");
        continue;
      }
      await successCronLog(cronLog.id, "Shop analytics synced successfully");
      log(ctx, "Shop analytics synced successfully", { shop: shop.shop, success: true, data: metrics.data })
      results.push({ shop: shop.shop, success: true, data: metrics.data });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      await failedCronLog(cronLog.id, errMsg);
      results.push({ shop: shop.shop, success: false, error: errMsg });
    }
  }
  return prepareSuccessResponse(
    results,
    "Shop Analytics Synced Successfully",
  );
};
