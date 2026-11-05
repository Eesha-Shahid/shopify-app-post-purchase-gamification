import { Redis } from "ioredis";

const createRedisClient = () => {
  const url = process.env.REDIS_URL!;
  console.log("[redis] connecting to:", url.replace(/:[^:@]+@/, ":****@")); // mask password
  return new Redis(url, {
    maxRetriesPerRequest: null,
    tls: url.startsWith("rediss://") ? {} : undefined,
  });
};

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