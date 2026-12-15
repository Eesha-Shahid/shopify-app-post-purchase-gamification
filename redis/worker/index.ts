// First, so everything logged afterwards is printed on one line.
import "app/utils/single-line-console";
import emailWorker from "./email.worker";
import noteWorker from "./note.worker";
import cartWorker from "./cart.worker";
import orderWorker from "./order.worker";
import orderStatusWorker from "./order-status.worker";
import previewGenerationWorker from "./preview-generation.worker";
import { orderEditWorker } from "./order-edit.worker";
import { orderPaidWorker } from "./order-paid.worker";
import { analyticsWorker } from "./analytics.worker";
import * as queues from "../queue";
import { startMetricsServer } from "../../server/metrics";
import { trackQueues, trackWorker } from "./job-metrics";

[
  emailWorker,
  noteWorker,
  cartWorker,
  orderWorker,
  orderStatusWorker,
  previewGenerationWorker,
  orderEditWorker,
  orderPaidWorker,
  analyticsWorker,
].forEach((worker) => trackWorker(worker));
trackQueues(Object.values(queues));

startMetricsServer({ role: "worker", port: Number(process.env.METRICS_PORT) || 9092 });
