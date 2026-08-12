// redis/worker/order-status.worker.ts
import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { redis } from "../client";
import { unauthenticated } from "app/shopify.server";
import { updateOrderStatus } from "app/api";
import { OrderStatus } from "app/constants/enums";
import { log, error } from "app/utils/logger";
import { resolveAll } from "redis/utils";

type OrderStatusJobData = {
  shop: string;
  orderID: string;
  status: OrderStatus.Cancelled | OrderStatus.Refunded;
  orderNumber?: number;
  refundLineItems?: unknown;
};

const worker = new Worker<OrderStatusJobData>(
  "order-status",
  async (job: Job<OrderStatusJobData>) => {
    const ctx = "worker/order-status.worker.ts";
    const { shop, orderID, status } = job.data;

    log(ctx, "Processing order status job", { shop, orderID, status, attempt: job.attemptsMade + 1 });

    const { admin } = await unauthenticated.admin(shop);

    const [result] = await resolveAll([ updateOrderStatus(admin, shop, Number(orderID), status) ])

    if (result.error) {
      throw new Error(result.error);
    }

    log(ctx, "Order status updated", { shop, orderID, status, result: result.data });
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
    shop: job?.data?.shop,
    orderID: job?.data?.orderID,
    status: job?.data?.status,
    attemptsMade: job?.attemptsMade,
    error: err.message,
  });
});

export default worker;