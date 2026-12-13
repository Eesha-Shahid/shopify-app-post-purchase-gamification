import { Worker } from "bullmq";
import { syncShopAnalytics } from "app/api/analytics-sync.server";
import { log } from "app/utils/logger";
import { redis } from "redis/client";
import { QUEUE_SUFFIX } from "redis/queue-env";
import { AnalyticsSyncJobData } from "redis/types";

const ctx = "worker/analytics.worker.ts";

// Runs the analytics sync here, on the worker machines, instead of inside an
// HTTP request on the app machine, where a long sync starved webhooks and ran
// the server out of memory. One shop at a time keeps memory and Shopify API
// use flat however many syncs are queued.
export const analyticsWorker = new Worker<AnalyticsSyncJobData>(
  `analytics${QUEUE_SUFFIX}`,
  async (job) => {
    const start = Date.now();
    const { shop, year, month } = job.data;
    const result = await syncShopAnalytics(shop, year, month);
    return { ...result, duration: Date.now() - start };
  },
  { connection: redis, concurrency: 1 },
);

analyticsWorker.on("completed", (job) => {
  log(ctx, "completed", {
    shop: job.data.shop,
    year: job.data.year,
    month: job.data.month,
    success: job.returnvalue?.success,
    duration: `${((job.returnvalue?.duration ?? 0) / 1000).toFixed(1)}s`,
  });
});

analyticsWorker.on("failed", (job, err) => {
  log(ctx, "failed", {
    shop: job?.data?.shop ?? "unknown",
    error: err.message,
  });
});
