import crypto from "crypto";
import { redis } from "redis/client";

export const withCampaignLock = async <T>(
  campaignID: number,
  fn: () => Promise<T>,
): Promise<T> => {
  const lockKey = `campaign-lock:${campaignID}`;
  const lockToken = crypto.randomUUID();

  // Try to acquire lock (5s TTL as safety net)
  const acquired = await redis.set(lockKey, lockToken, "EX", 5, "NX");

  if (!acquired) {
    throw new Error("Campaign is already being processed.");
  }

  try {
    return await fn();
  } finally {
    // Release lock atomically — only if we own it
    await redis.eval(
      `if redis.call("get", KEYS[1]) == ARGV[1] then
         return redis.call("del", KEYS[1])
       else return 0 end`,
      1,
      lockKey,
      lockToken,
    );
  }
};