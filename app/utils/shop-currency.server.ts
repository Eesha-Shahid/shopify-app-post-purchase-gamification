import { unauthenticated } from "app/shopify.server";
import { error } from "app/utils/logger";

// A store's currency rarely changes, so one lookup a day per shop is enough.
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
// The game waits for this while loading, so don't let a slow reply hold it up.
const LOOKUP_TIMEOUT_MS = 2000;
const cache = new Map<string, { currency: string; fetchedAt: number }>();

async function fetchShopCurrency(shop: string): Promise<string> {
  const { admin } = await unauthenticated.admin(shop);
  const response = await admin.graphql(`#graphql
    query GetShopCurrency { shop { currencyCode } }`);
  const { data } = await response.json();
  const currency = data?.shop?.currencyCode;
  if (!currency) throw new Error("No currency in Shopify's response");
  cache.set(shop, { currency, fetchedAt: Date.now() });
  return currency;
}

/** The store's own currency, e.g. "SGD". Null if Shopify can't be reached, so callers still work. */
export async function getShopCurrency(shop: string): Promise<string | null> {
  const cached = cache.get(shop);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached.currency;

  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      fetchShopCurrency(shop),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Timed out")), LOOKUP_TIMEOUT_MS);
      }),
    ]);
  } catch (err) {
    error("shop-currency.server.ts", "Failed to fetch shop currency", { shop, error: String(err) });
    return cached?.currency ?? null;
  } finally {
    clearTimeout(timer);
  }
}
