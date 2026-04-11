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
    // Another player is generating a prize for this campaign
    // Wait 100ms and retry once before giving up
    await new Promise((r) => setTimeout(r, 100));
    return withCampaignLock(campaignID, fn);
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