// Prometheus metrics, served on a private port that Fly scrapes into the
// org's Prometheus (see [[metrics]] in fly.toml). Shared by the web server
// and the queue worker; `role` tells their series apart, since on staging
// both run on the same machine and in the same Fly process group.
import http from "node:http";
import client from "prom-client";

export const register = new client.Registry();

export function startMetricsServer({ role, port }: { role: "web" | "worker"; port: number }) {
  register.setDefaultLabels({ role });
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
