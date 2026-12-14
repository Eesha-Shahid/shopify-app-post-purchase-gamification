// Prometheus metrics, served on a private port that Fly scrapes into the
// org's Prometheus (see [[metrics]] in fly.toml). Shared by the web server
// and the queue worker; `role` tells their series apart, since on staging
// both run on the same machine and in the same Fly process group.
import http from "node:http";
import client from "prom-client";

export const register = new client.Registry();

// A short environment name for dashboards. Fly's own `app` label carries the
// full app name; this one reads `production` or `staging`.
function environment(): string {
  const flyApp = process.env.FLY_APP_NAME;
  if (!flyApp) return "local";
  return flyApp.endsWith("-staging") ? "staging" : "production";
}

// Fly scrapes one metrics port per machine. Where the worker shares the web
// machine (staging), the web server fetches the worker's metrics from
// METRICS_INCLUDE_URLS and serves both. Each metric family must appear once,
// so samples are merged under a single HELP/TYPE header.
const includeUrls = (process.env.METRICS_INCLUDE_URLS ?? "")
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean);

type Family = { header: string[]; samples: string[] };

function parseFamilies(text: string, into: Map<string, Family>) {
  let current: Family | undefined;
  for (const line of text.split("\n")) {
    if (!line) continue;
    const help = line.match(/^# HELP (\S+)/);
    if (help) {
      current = into.get(help[1]);
      if (!current) {
        current = { header: [line], samples: [] };
        into.set(help[1], current);
      }
      continue;
    }
    if (line.startsWith("# TYPE ")) {
      if (current && current.header.length === 1) current.header.push(line);
      continue;
    }
    current?.samples.push(line);
  }
}

async function metricsBody(role: "web" | "worker"): Promise<string> {
  const own = await register.metrics();
  // Only the web server includes others (the worker would fetch itself).
  if (role !== "web" || includeUrls.length === 0) return own;
  const families = new Map<string, Family>();
  parseFamilies(own, families);
  const others = await Promise.allSettled(
    includeUrls.map((u) => fetch(u, { signal: AbortSignal.timeout(2000) }).then((r) => r.text())),
  );
  for (const other of others) {
    // The worker may be restarting: serve what we have.
    if (other.status === "fulfilled") parseFamilies(other.value, families);
  }
  return [...families.values()].map((f) => [...f.header, ...f.samples].join("\n")).join("\n\n") + "\n";
}

export function startMetricsServer({ role, port }: { role: "web" | "worker"; port: number }) {
  register.setDefaultLabels({ env: environment(), role });
  client.collectDefaultMetrics({ register });

  const server = http.createServer(async (req, res) => {
    if (req.url !== "/metrics") {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await metricsBody(role);
      res.writeHead(200, { "Content-Type": register.contentType }).end(body);
    } catch (err) {
      res.writeHead(500).end(String(err));
    }
  });
  // "::" accepts IPv6 (Fly's private network, where the scraper connects)
  // and IPv4 alike.
  server.listen(port, "::");
  return server;
}
