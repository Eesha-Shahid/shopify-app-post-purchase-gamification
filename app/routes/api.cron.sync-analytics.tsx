import { LoaderFunctionArgs } from "react-router";
import prisma from "app/db.server";
import { analyticsQueue } from "redis/queue";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { error, log } from "app/utils/logger";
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

// Queues one analytics job per shop and returns 202 straight away. The work
// runs on the analytics worker (redis/worker/analytics.worker.ts), one shop at
// a time; each shop's progress is recorded in CronLog, which the internal
// admin dashboard polls.
export const action = async ({ request }: LoaderFunctionArgs) => {
  try {
    const [authenticate] = await resolveAll([authenticateCron(request)]);
    if (authenticate.error) {
      return prepareFailedResponse(authenticate.error, "Unauthorized", 401);
    }

    const { year, month } = await request.json();
    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12
    ) {
      throw new HttpError("year and month must be integers, month 1-12", 400);
    }

    const shops = await prisma.session.findMany({ select: { shop: true } });

    // jobId makes a repeat request for the same shop and month a no-op while
    // the first is still waiting or running, so overlapping triggers (the
    // schedule, the admin "Sync current month" button, a backfill) don't
    // stack up duplicate work.
    await analyticsQueue.addBulk(
      shops.map(({ shop }) => ({
        name: "sync-shop-analytics",
        data: { shop, year, month },
        opts: { jobId: `analytics-${shop}-${year}-${month}` },
      })),
    );

    log("cron/sync-analytics", "Queued analytics sync", {
      year,
      month,
      shops: shops.length,
    });
    return prepareSuccessResponse(
      { queued: shops.length, year, month },
      "Shop Analytics Sync Queued",
      202,
    );
  } catch (err) {
    if (err instanceof HttpError) {
      return prepareFailedResponse(err.message, null, err.status);
    }
    error("cron/sync-analytics", "Failed to queue analytics sync", err);
    return prepareFailedResponse(err, "Failed to Queue Analytics Sync", 500);
  }
};
