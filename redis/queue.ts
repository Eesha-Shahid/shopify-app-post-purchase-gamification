import { JobsOptions, Queue } from "bullmq";
import { redis } from "./client";

const DEFAULT_JOB_OPTIONS = {
  removeOnComplete: {
    age: 60 * 60 * 24 * 7, // 7 days
    count: 1000,
  },
  removeOnFail: false,
} as JobsOptions;

export const emailQueue = new Queue("emails", {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
export const noteQueue = new Queue("notes", { connection: redis, defaultJobOptions: DEFAULT_JOB_OPTIONS });
export const cartQueue = new Queue("cart", { connection: redis, defaultJobOptions: DEFAULT_JOB_OPTIONS });
export const orderQueue = new Queue("orders", { connection: redis, defaultJobOptions: DEFAULT_JOB_OPTIONS });
export const orderStatusQueue = new Queue("order-status", {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
