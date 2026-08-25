import { LoaderFunctionArgs } from "react-router";
import prisma from "app/db.server";
import { insertShopAnalytics } from "app/api/analytics.server";
import { unauthenticated } from "app/shopify.server";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { failedCronLog, startCronLog, successCronLog } from "app/utils/cron";
import { error } from "app/utils/logger";
import { HttpError } from "app/utils/error";

export const authenticateCron = async (request: Request) => {
  try {
    const providedSecret = request.headers.get("x-cron-secret");
    const expectedSecret = process.env.CRON_SECRET;

    console.log("[authenticateCron] debug", {
      hasProvidedSecret: Boolean(providedSecret),
      providedSecretLength: providedSecret?.length ?? 0,
      hasExpectedSecret: Boolean(expectedSecret),
      expectedSecretLength: expectedSecret?.length ?? 0,
      providedSecretTail: providedSecret?.slice(-4),
      expectedSecretTail: expectedSecret?.slice(-4),
    });

    if (!expectedSecret) {
      throw new HttpError("CRON_SECRET is not configured on the server", 500);
    }
    if (!providedSecret || providedSecret !== expectedSecret) {
      throw new HttpError("Invalid or missing cron secret", 401);
    }

    return prepareSuccessResponse(true, "Cron Authenticated Successfully");
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Cron Authentication Failed");
  }
};

export const action = async ({ request }: LoaderFunctionArgs) => {
  console.log("[sync-analytics] action invoked", {
    url: request.url,
    method: request.method,
    hasSecretHeader: request.headers.has("x-cron-secret"),
  });

  try {
    const [authenticate] = await resolveAll([authenticateCron(request)]);
    console.log("[sync-analytics] auth result", {
      success: !authenticate.error,
      error: authenticate.error,
    });
    if (authenticate.error) throw new Error(authenticate.error);

    const body = await request.json();
    console.log("[sync-analytics] parsed body", body);
    const { year, month } = body;

    const shops = await prisma.session.findMany({
      select: { id: true, shop: true, accessToken: true },
    });
    console.log("[sync-analytics] shops found", { count: shops.length });

    const results = [];
    for (const shop of shops) {
      console.log("[sync-analytics] processing shop", shop.shop);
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
          console.log("[sync-analytics] shop failed", {
            shop: shop.shop,
            error: metrics.error,
          });
          await failedCronLog(cronLog.id, metrics.error);
          results.push({
            shop: shop.shop,
            success: false,
            error: metrics.error,
          });
          error(ctx, metrics.error, "Failed to sync analytics");
          continue;
        }
        console.log("[sync-analytics] shop succeeded", shop.shop);
        await successCronLog(cronLog.id, "Shop analytics synced successfully");
        results.push({ shop: shop.shop, success: true, data: metrics.data });
      } catch (err) {
        let errMsg: string;
        if (err instanceof Response) {
          // unauthenticated.admin() throws a Response, not an Error, when the
          // shop has no valid offline session (uninstalled, revoked, never installed).
          let body: string;
          try {
            body = await err.text();
          } catch {
            body = "(could not read response body)";
          }
          errMsg = `HTTP ${err.status} ${err.statusText}: ${body}`;
          console.error("[sync-analytics] shop threw a Response", {
            shop: shop.shop,
            status: err.status,
            statusText: err.statusText,
            body,
          });
        } else if (err instanceof Error) {
          errMsg = err.message;
        } else {
          errMsg = String(err);
        }
        console.log("[sync-analytics] shop threw", {
          shop: shop.shop,
          error: errMsg,
        });
        await failedCronLog(cronLog.id, errMsg);
        results.push({ shop: shop.shop, success: false, error: errMsg });
      }
    }

    console.log("[sync-analytics] complete", {
      total: results.length,
      failed: results.filter((r) => !r.success).length,
    });
    return prepareSuccessResponse(
      results,
      "Shop Analytics Synced Successfully",
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("[sync-analytics] fatal error before/between shops", errMsg);
    return prepareFailedResponse(errMsg, "Failed to Sync Analytics", 500);
  }
};
