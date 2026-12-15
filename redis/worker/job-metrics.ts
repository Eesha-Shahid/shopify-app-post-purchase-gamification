// Prometheus metrics for the job queues, served by the worker's metrics port
// (see server/metrics.ts).
import type { Job, Queue, Worker } from "bullmq";
import client from "prom-client";
import { error } from "app/utils/logger";
import { QUEUE_SUFFIX } from "redis/queue-env";
import { register } from "../../server/metrics";

// Often enough to notice a backlog without adding much Redis traffic.
const QUEUE_POLL_MS = 60_000;

// Every reason a queue's jobs return with `skipped: true`. Listed so each
// series can start at 0; a reason missing here is counted as "other".
const ORDER_SKIP_REASONS = [
  "no_active_subscription",
  "no_active_campaign",
  "pos_order_excluded",
  "not_enough_credit",
];
const SKIP_REASONS: Record<string, string[]> = {
  orders: [...ORDER_SKIP_REASONS, "already_processed"],
  "order-paid": [
    "no_order_record",
    "order_lookup_failed",
    "no_pending_additions",
    "still_outstanding",
  ],
  // An edit to an order we have no record of is handled like a new order.
  "order-edit": ["items_not_found", ...ORDER_SKIP_REASONS],
  "order-status": ["no_order_record"],
  emails: ["order_not_found", "no_customer_email"],
  "preview-generation": ["unsupported_game_type", "campaign_not_found"],
};

const STATES = ["waiting", "active", "delayed"] as const;

const jobsTotal = new client.Counter({
  name: "jobs_total",
  help: "Job attempts by result. `retried` failed but will run again; `failed` will not. Skipped jobs have a `reason`.",
  labelNames: ["queue", "result", "reason"],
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

const queueJobs = new client.Gauge({
  name: "queue_jobs",
  help: "Jobs currently in the queue by state, read once a minute.",
  labelNames: ["queue", "state"],
  registers: [register],
});

// The same name in every environment; the `env` label tells them apart.
const queueLabel = (name: string) =>
  QUEUE_SUFFIX && name.endsWith(QUEUE_SUFFIX)
    ? name.slice(0, -QUEUE_SUFFIX.length)
    : name;

// Some jobs give up by returning `{ error }` instead of throwing. BullMQ
// calls those completed, but the work wasn't done.
const labelsFor = (queue: string, value: unknown) => {
  const outcome = value as {
    skipped?: boolean;
    reason?: string;
    error?: unknown;
  } | null;
  if (outcome?.error) return { queue, result: "failed" };
  if (!outcome?.skipped) return { queue, result: "completed" };
  const known = SKIP_REASONS[queue]?.find((r) => r === outcome.reason);
  return { queue, result: "skipped", reason: known ?? "other" };
};

export function trackWorker(worker: Worker) {
  const queue = queueLabel(worker.name);

  // Start every series at 0, so the first failure shows up as an increase.
  for (const result of ["completed", "retried", "failed"]) {
    jobsTotal.inc({ queue, result }, 0);
  }
  for (const reason of [...(SKIP_REASONS[queue] ?? []), "other"]) {
    jobsTotal.inc({ queue, result: "skipped", reason }, 0);
  }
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
    jobsTotal.inc(labelsFor(queue, value));
    observeDuration(job);
  });

  worker.on("failed", (job) => {
    // BullMQ sets finishedOn only when no attempts are left.
    const willRetry = job !== undefined && !job.finishedOn;
    jobsTotal.inc({ queue, result: willRetry ? "retried" : "failed" });
    if (job) observeDuration(job);
  });
}

export function trackQueues(queues: Queue[], pollMs = QUEUE_POLL_MS) {
  let polling = false;

  const poll = async () => {
    // Commands wait forever while Redis is unreachable. Drop the old counts
    // rather than keep reporting them as current.
    if (polling) {
      queueJobs.reset();
      return;
    }
    polling = true;
    try {
      await Promise.all(
        queues.map(async (q) => {
          const counts = await q.getJobCounts(...STATES);
          for (const state of STATES) {
            queueJobs.set({ queue: queueLabel(q.name), state }, counts[state] ?? 0);
          }
        }),
      );
    } catch (err) {
      queueJobs.reset();
      error("worker/job-metrics.ts", "Failed to read queue sizes", { err: String(err) });
    } finally {
      polling = false;
    }
  };

  void poll();
  return setInterval(poll, pollMs);
}
