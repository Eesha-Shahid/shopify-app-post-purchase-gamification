// Prometheus metrics for the job queues, served by the worker's metrics port
// (see server/metrics.ts).
import type { Job, Worker } from "bullmq";
import client from "prom-client";
import { QUEUE_SUFFIX } from "redis/queue-env";
import { register } from "../../server/metrics";

const RESULTS = ["completed", "skipped", "retried", "failed"] as const;

const jobsTotal = new client.Counter({
  name: "jobs_total",
  help: "Job attempts by result. `retried` failed but will run again; `failed` will not.",
  labelNames: ["queue", "result"],
  registers: [register],
});

const waitSeconds = new client.Histogram({
  name: "job_wait_seconds",
  help: "Time from a job being queued to its first attempt starting.",
  labelNames: ["queue"],
  buckets: [0.05, 0.1, 0.5, 1, 2.5, 5, 10, 30, 60, 120, 300, 900, 3600],
  registers: [register],
});

const durationSeconds = new client.Histogram({
  name: "job_duration_seconds",
  help: "Time one job attempt took to run, whatever its result.",
  labelNames: ["queue"],
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60, 120, 300],
  registers: [register],
});

// The same name in every environment; the `env` label tells them apart.
const queueLabel = (name: string) =>
  QUEUE_SUFFIX && name.endsWith(QUEUE_SUFFIX)
    ? name.slice(0, -QUEUE_SUFFIX.length)
    : name;

// Some jobs give up by returning `{ error }` instead of throwing. BullMQ
// calls those completed, but the work wasn't done.
const resultOf = (value: unknown): (typeof RESULTS)[number] => {
  const outcome = value as { skipped?: boolean; error?: unknown } | null;
  if (outcome?.error) return "failed";
  if (outcome?.skipped) return "skipped";
  return "completed";
};

export function trackWorker(worker: Worker) {
  const queue = queueLabel(worker.name);

  // Start every series at 0, so the first failure shows up as an increase.
  for (const result of RESULTS) jobsTotal.inc({ queue, result }, 0);
  waitSeconds.zero({ queue });
  durationSeconds.zero({ queue });

  const observeDuration = (job: Job) => {
    if (job.processedOn) {
      durationSeconds.observe({ queue }, (Date.now() - job.processedOn) / 1000);
    }
  };

  worker.on("active", (job) => {
    // Later attempts also wait out the retry delay, which isn't queueing.
    if (job.attemptsMade > 0 || !job.processedOn) return;
    const waited = job.processedOn - job.timestamp - (job.opts.delay ?? 0);
    waitSeconds.observe({ queue }, Math.max(waited, 0) / 1000);
  });

  worker.on("completed", (job, value) => {
    jobsTotal.inc({ queue, result: resultOf(value) });
    observeDuration(job);
  });

  worker.on("failed", (job) => {
    // BullMQ sets finishedOn only when no attempts are left.
    const willRetry = job !== undefined && !job.finishedOn;
    jobsTotal.inc({ queue, result: willRetry ? "retried" : "failed" });
    if (job) observeDuration(job);
  });
}
