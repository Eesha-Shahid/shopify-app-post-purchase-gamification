import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { redis } from "../client";
import { log, error } from "app/utils/logger";
import { resolveAll } from "redis/utils";
import { updateOrderStatus } from "redis/api/shopify/order.server";
import { OrderStatusJobData } from "redis/types";
import { QUEUE_SUFFIX } from "redis/queue-env";

const worker = new Worker<OrderStatusJobData>(
  `order-status${QUEUE_SUFFIX}`,
  async (job: Job<OrderStatusJobData>) => {
    const ctx = "worker/order-status.worker.ts";
    const { context, orderID, status, refundID, webhookId } = job.data;

    log(ctx, "Processing order status job", { shop: context.shop, orderID, status, refundID, attempt: job.attemptsMade + 1, webhookId });

    const [result] = await resolveAll([ updateOrderStatus(context, Number(orderID), status, refundID) ])

    if (result.error) {
      throw new Error(result.error);
    }

    log(ctx, "Order status updated", { shop: context.shop, orderID, status, refundID, result: result.data });
    return result.data;
  },
  { connection: redis, concurrency: 5 },
);

worker.on("completed", (job) => {
  if (job.returnvalue?.skipped) {
    log("ORDER-STATUS", "skipped (no credit record)", { jobId: job.id, orderID: job.data.orderID });
  } else {
    log("ORDER-STATUS", "completed", { jobId: job.id, result: job.returnvalue });
  }
});

worker.on("failed", (job, err) => {
  error("ORDER-STATUS", "failed", {
    jobId: job?.id,
    shop: job?.data?.context.shop,
    orderID: job?.data?.orderID,
    status: job?.data?.status,
    attemptsMade: job?.attemptsMade,
    error: err.message,
  });
});

export default worker;