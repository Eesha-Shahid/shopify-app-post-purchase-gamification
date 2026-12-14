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

export function startMetricsServer({ role, port }: { role: "web" | "worker"; port: number }) {
  register.setDefaultLabels({ env: environment(), role });
  client.collectDefaultMetrics({ register });

  const server = http.createServer(async (req, res) => {
    if (req.url !== "/metrics") {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await register.metrics();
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
