import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { NoteJobData } from "../types";
import { addPrizeNoteToOrder } from "redis/api";
import { log } from "app/utils/logger";

export const resolveAll = async (promises: Promise<Response>[]) => {
  const responses = await Promise.all(promises);
  return await Promise.all(responses.map((r) => r.json()));
};

const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

const worker = new Worker<NoteJobData>(
  "notes",
  async (job: Job<NoteJobData>) => {
    const start = Date.now();
    const { context, orderID } = job.data;

    const [response] = await resolveAll([
      addPrizeNoteToOrder(context, orderID),
    ]);
    console.log({ response })
    if (response.error) throw new Error(response.error);
    return { duration: Date.now() - start };
  },
  { connection, concurrency: 5 },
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