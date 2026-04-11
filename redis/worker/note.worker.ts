import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { NoteJobData } from "../types";
import { addPrizeNoteToOrder } from "redis/api";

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
    const { context, orderID } = job.data;

    const [response] = await resolveAll([
      addPrizeNoteToOrder(context, orderID),
    ]);
    if (response.error) throw new Error(response.error);
  },
  { connection, concurrency: 5 },
);

worker.on("completed", (job) => {
  console.log(`Note job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.error(`Note job ${job?.id} failed:`, err);
});