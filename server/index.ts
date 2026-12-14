// Production web server. Does what `react-router-serve` did (compression,
// static assets, morgan request logs, the React Router handler) and adds
// per-route request metrics on a private port.
import path from "node:path";
import url from "node:url";
import compression from "compression";
import express, { type RequestHandler } from "express";
import morgan from "morgan";
import client from "prom-client";
import { createRequestHandler } from "@react-router/express";
import { matchRoutes, type RouteObject, type ServerBuild } from "react-router";
import { register, startMetricsServer } from "./metrics";

const PORT = Number(process.env.PORT) || 3000;
const METRICS_PORT = Number(process.env.METRICS_PORT) || 9091;
const buildPath = path.resolve("build/server/index.js");
const build: ServerBuild = await import(url.pathToFileURL(buildPath).href);
const clientDir = path.resolve(path.dirname(buildPath), "../client");

// ---- Route labels ---------------------------------------------------------
// Label requests by the matched React Router route, never the raw URL, so
// the number of series stays bounded no matter what paths bots try.

type BuildRoute = NonNullable<ServerBuild["routes"][string]>;

function routeTree(routes: ServerBuild["routes"]): RouteObject[] {
  const byParent = new Map<string | undefined, BuildRoute[]>();
  for (const route of Object.values(routes)) {
    if (!route) continue;
    const siblings = byParent.get(route.parentId) ?? [];
    siblings.push(route);
    byParent.set(route.parentId, siblings);
  }
  const toTree = (parentId: string | undefined): RouteObject[] =>
    (byParent.get(parentId) ?? []).map((route) =>
      route.index
        ? { id: route.id, path: route.path, index: true, caseSensitive: route.caseSensitive }
        : {
            id: route.id,
            path: route.path,
            caseSensitive: route.caseSensitive,
            children: toTree(route.id),
          },
    );
  return toTree(undefined);
}

const routes = routeTree(build.routes);
const PROXY_BLOCKS = ["game_bar", "icon_widget", "cart_progress", "theme_ping", "i18n"];

function routeLabel(pathname: string, search: string): string {
  // React Router's lazy route discovery, answered by the framework itself.
  if (pathname === "/__manifest") return "__manifest";
  // Single fetch loads loader data from `<path>.data`.
  const isData = pathname.endsWith(".data");
  const routePath = isData ? pathname.slice(0, -".data".length) || "/" : pathname;
  const matches = matchRoutes(routes, routePath);
  if (!matches) return "unmatched";
  const id = (matches[matches.length - 1].route.id ?? "").replace(/^routes\//, "");
  if (id === "app.proxy") {
    const block = new URLSearchParams(search).get("block") ?? "";
    const handle = PROXY_BLOCKS.find((h) => block.includes(h)) ?? "other";
    return `proxy:${handle}`;
  }
  return isData ? `${id}.data` : id;
}

// ---- Metrics ----------------------------------------------------------------

const DURATION_BUCKETS = [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30];

const httpRequests = new client.Counter({
  name: "http_requests_total",
  help: "HTTP requests handled, by route, method and status",
  labelNames: ["route", "method", "status"],
  registers: [register],
});
const httpDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP response time, by route, method and status",
  labelNames: ["route", "method", "status"],
  buckets: DURATION_BUCKETS,
  registers: [register],
});
const webhookRequests = new client.Counter({
  name: "webhook_requests_total",
  help: "Shopify webhooks received, by topic and status",
  labelNames: ["topic", "status"],
  registers: [register],
});
const webhookDuration = new client.Histogram({
  name: "webhook_request_duration_seconds",
  help: "Shopify webhook response time, by topic and status",
  labelNames: ["topic", "status"],
  buckets: DURATION_BUCKETS,
  registers: [register],
});

const recordRequest: RequestHandler = (req, res, next) => {
  const start = process.hrtime.bigint();
  res.once("finish", () => {
    const seconds = Number(process.hrtime.bigint() - start) / 1e9;
    const [pathname, search = ""] = req.originalUrl.split("?");
    const route = routeLabel(pathname, search);
    const labels = { route, method: req.method, status: String(res.statusCode) };
    httpRequests.inc(labels);
    httpDuration.observe(labels, seconds);
    if (route.startsWith("webhooks.")) {
      // webhooks.app.orders.paid -> orders/paid
      const topic = route.replace(/^webhooks\.(app\.)?/, "").replaceAll(".", "/");
      const webhookLabels = { topic, status: labels.status };
      webhookRequests.inc(webhookLabels);
      webhookDuration.observe(webhookLabels, seconds);
    }
  });
  next();
};

// ---- Server -----------------------------------------------------------------

const app = express();
app.disable("x-powered-by");
app.use(compression());
app.use(
  "/assets",
  express.static(path.join(clientDir, "assets"), { immutable: true, maxAge: "1y" }),
);
app.use(express.static(clientDir));
app.use(express.static("public", { maxAge: "1h" }));
app.use(morgan("tiny"));
// After the static handlers: only requests React Router handles are recorded.
app.use(recordRequest);
app.all("*", createRequestHandler({ build, mode: process.env.NODE_ENV }));

const server = app.listen(PORT, () => {
  console.log(`[server] http://localhost:${PORT}`);
});
const metricsServer = startMetricsServer({ role: "web", port: METRICS_PORT });

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    metricsServer.close();
    server.close(console.error);
  });
}
