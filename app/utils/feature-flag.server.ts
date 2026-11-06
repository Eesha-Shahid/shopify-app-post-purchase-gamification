import db from "app/db.server";

function hashShopToBucket(shop: string): number {
  let hash = 0;
  for (let i = 0; i < shop.length; i++) {
    hash = (hash << 5) - hash + shop.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 100;
}

export async function isFeatureEnabled(key: string, shop: string): Promise<boolean> {
  const flag = await db.featureFlag.findUnique({
    where: { key },
    include: { whitelistedShops: { where: { shop } } },
  });

  if (!flag || !flag.enabled) return false;
  if (flag.whitelistedShops.length > 0) return true; // whitelist always wins, regardless of rollout %

  return hashShopToBucket(shop) < flag.rolloutPercent;
}