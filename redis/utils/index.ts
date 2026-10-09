import { log } from "app/utils/logger";
import crypto from "node:crypto";

export const resolveAll = async (promises: Promise<Response>[]) => {
  const responses = await Promise.all(promises);
  return await Promise.all(responses.map((r) => r.json()));
};

export function signGameToken(token: string) {
  log("redis/utils/index.ts", "Signing game token", { token, shopifyApiSecretPresent: process.env.SHOPIFY_API_SECRET });
  return crypto
    .createHmac("sha256", process.env.SHOPIFY_API_SECRET!)
    .update(`token=${token}`)
    .digest("hex");
}

export function buildGameLink(shop: string, token: string, hmac: string) {
  log("utils/index.ts", "Building game link", { appUrl: process.env.VITE_APP_URL, shop, token, hmac });
  return `${process.env.VITE_APP_URL}?shop=${shop}&token=${token}&hmac=${hmac}`
}

export const calculateCampaignStatus = (
  status: number,
  start: string,
  end: string | null
): number => {
  if (status === 2) return status;

  const now = new Date();
  const startDate =  new Date(start);
  const endDate = end ? new Date(end) : null;

  if (now < startDate) return 3;
  
  if (now >= startDate) {
    if (endDate) {
      if (now <= endDate) return 1;
      return 4;
    }
    return 1;
  }

  return status;
}