const rateCache = new Map<string, { rate: number; fetchedAt: number }>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export const convertCurrency = async (
  amount: number,
  fromCurrency: string,
  toCurrency: string,
): Promise<number> => {
  if (fromCurrency === toCurrency) return amount;

  const cacheKey = `${fromCurrency}_${toCurrency}`;
  const cached = rateCache.get(cacheKey);
  const now = Date.now();

  let rate: number;
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    rate = cached.rate;
  } else {
    const response = await fetch(
      `https://api.exchangerate-api.com/v4/latest/${fromCurrency}`,
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch exchange rate: ${response.statusText}`);
    }
    const data = await response.json();
    rate = data.rates[toCurrency];
    if (!rate) {
      throw new Error(`No exchange rate found for ${fromCurrency} -> ${toCurrency}`);
    }
    rateCache.set(cacheKey, { rate, fetchedAt: now });
  }

  return amount * rate;
};