import { JobsOptions, Queue } from "bullmq";
import { redis } from "./client";
import { QUEUE_SUFFIX } from "./queue-env";

const DEFAULT_JOB_OPTIONS = {
  removeOnComplete: {
    age: 60 * 60 * 24 * 7, // 7 days
    count: 1000,
  },
  removeOnFail: false,
} as JobsOptions;

export const emailQueue = new Queue(`emails${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
export const noteQueue = new Queue(`notes${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
export const cartQueue = new Queue(`cart${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
export const orderQueue = new Queue(`orders${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
export const orderStatusQueue = new Queue(`order-status${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
export const previewGenerationQueue = new Queue(`preview-generation${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
export const orderEditQueue = new Queue(`order-edit${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS
})
export const orderPaidQueue = new Queue(`order-paid${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
});
// One job per shop per month. A job is removed as soon as it finishes so the
// same shop and month can be queued again by the next sync; while it is
// still waiting or running, a second request for it is ignored (same jobId).
export const analyticsQueue = new Queue(`analytics${QUEUE_SUFFIX}`, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: true,
  },
});
