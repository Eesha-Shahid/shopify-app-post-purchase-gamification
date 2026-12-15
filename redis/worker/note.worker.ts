import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { redis } from "../client";
import { NoteJobData } from "../types";
import { addPrizeNoteToOrder } from "redis/api";
import { log } from "app/utils/logger";
import { resolveAll } from "redis/utils";
import { QUEUE_SUFFIX } from "../queue-env";

const worker = new Worker<NoteJobData>(
  `notes${QUEUE_SUFFIX}`,
  async (job: Job<NoteJobData>) => {
    const start = Date.now();
    const { context, orderID } = job.data;

    const [response] = await resolveAll([
      addPrizeNoteToOrder(context, orderID),
    ]);
    if (response.error) throw new Error(response.error);
    return { duration: Date.now() - start };
  },
  { connection: redis, concurrency: 5 },
);

worker.on("completed", (job) => {
  log("NOTE", "completed", {
    jobId: job.id,
    jobName: job.name,
    orderID: job.data.orderID,
    duration: `${(job.returnvalue?.duration / 1000).toFixed(2)}s`
  });
});

worker.on("failed", (job, err) => {
  log("NOTE", "failed", {
    jobId: job?.id ?? "unknown",
    jobName: job?.name,
    orderID: job?.data?.orderID ?? "unknown",
    attemptsMade: job?.attemptsMade,
    error: err.message
  });
});

export default worker;
