import { formatWithOptions, type InspectOptions } from "node:util";

// Makes every console.log/info/warn/error/debug call print exactly one line,
// so log search and log drains (Fly, Grafana) treat each entry as one event.
// app/utils/logger.ts already writes its data as one-line JSON; this also
// covers direct console calls in our code and in libraries (Prisma, BullMQ,
// the Shopify SDK), which would otherwise spread objects and stack traces
// over many lines.
//
// Objects are printed with util.inspect on one line (breakLength: Infinity),
// keeping console.log's own formatting (%s placeholders, Error stacks,
// circular references, BigInt). Any line breaks left in the result, such as
// in stack traces or multi-line strings, are written as a literal "\n".
//
// Import this once, first, in each process entry point: the web server
// (app/entry.server.tsx) and the workers (redis/worker/index.ts).

const INSPECT_OPTIONS: InspectOptions = {
  breakLength: Infinity,
  compact: true,
  depth: 6,
  colors: false,
};

const toSingleLine = (args: unknown[]) =>
  formatWithOptions(INSPECT_OPTIONS, ...args).replace(/\r?\n/g, "\\n");

const METHODS = ["log", "info", "warn", "error", "debug"] as const;

declare global {
  // eslint-disable-next-line no-var
  var __singleLineConsole: boolean | undefined;
}

// Guarded so dev-server reloads don't wrap the methods twice.
if (!globalThis.__singleLineConsole) {
  globalThis.__singleLineConsole = true;
  for (const method of METHODS) {
    const write = console[method].bind(console);
    console[method] = (...args: unknown[]) => write(toSingleLine(args));
  }
}

export {};
