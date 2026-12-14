// First, so everything logged afterwards is printed on one line.
import "app/utils/single-line-console";
import "./email.worker"
import "./note.worker";
import "./cart.worker";
import "./order.worker";
import "./order-status.worker";
import "./preview-generation.worker";
import "./order-edit.worker";
import "./order-paid.worker";
import "./analytics.worker";
import { startMetricsServer } from "../../server/metrics.js";

startMetricsServer({ role: "worker", port: Number(process.env.METRICS_PORT) || 9092 });
