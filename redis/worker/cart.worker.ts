import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { CartJobData } from "../types";
import { addFreeProductsToOrder } from "redis/api";
import { resolveAll } from "app/utils";
import { log } from "app/utils/logger";

const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

const worker = new Worker<CartJobData>(
  "cart",
  async (job: Job<CartJobData>) => {
    const start = Date.now();
    const { context, orderID, products } = job.data;

    const [response] = await resolveAll([
      addFreeProductsToOrder(context, orderID, products),
    ]);
    if (response.error) throw new Error(response.error); // triggers retry
    return { duration: Date.now() - start };
  },
  { connection, concurrency: 5 },
);

worker.on("completed", (job) => {
  log("CART", "completed", {
    jobId: job.id,
    jobName: job.name,
    orderID: job.data.orderID,
    duration: `${(job.returnvalue?.duration / 1000).toFixed(2)}s`
  });
});

worker.on("failed", (job, err) => {
  log("CART", "failed", {
    jobId: job?.id ?? "unknown",
    jobName: job?.name,
    orderID: job?.data?.orderID ?? "unknown",
    attemptsMade: job?.attemptsMade,
    error: err.message
  });
});