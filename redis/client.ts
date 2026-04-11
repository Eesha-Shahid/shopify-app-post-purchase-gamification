import { Redis } from "ioredis";

const createRedisClient = () =>
  new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: null,
    tls: process.env.REDIS_URL?.startsWith("rediss://") ? {} : undefined,
  });

let redis: Redis;

declare global {
  // eslint-disable-next-line no-var
  var __redis: Redis | undefined;
}

if (process.env.NODE_ENV === "production") {
  redis = createRedisClient();
} else {
  if (!global.__redis) {
    global.__redis = createRedisClient();
  }
  redis = global.__redis;
}

export { redis };