import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { CartJobData } from "../types";
import { addFreeProductsToOrder } from "redis/api";
import { resolveAll } from "app/utils";

const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

const worker = new Worker<CartJobData>(
  "cart",
  async (job: Job<CartJobData>) => {
    const { context, orderID, products } = job.data;

    const [response] = await resolveAll([
      addFreeProductsToOrder(context, orderID, products),
    ]);
    if (response.error) throw new Error(response.error); // triggers retry
  },
  { connection, concurrency: 5 },
);

worker.on("completed", (job) => {
  console.log(`Cart job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.error(`Cart job ${job?.id} failed:`, err);
});