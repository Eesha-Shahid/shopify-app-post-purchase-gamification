import { extractHmac, extractToken } from "@src/utils";

const token = extractToken() ?? "";
const hmac = extractHmac() ?? "";
const appURL = import.meta.env.VITE_SHOPIFY_APP_URL ?? "";
const shop = import.meta.env.VITE_SHOPIFY_STORE_DOMAIN ?? "";

async function fetchGameAPI(params: Record<string, string | number>) {
  if (!appURL || !shop)  {
    return {
      error: "The game service is currently unavailable. Please try again later.",
      message: "Network error",
      status: 503,
    };
  }

  if (!token || !hmac) {
    return {
      error: "Unauthorized access.",
      message: "Missing authentication credentials.",
      status: 401,
    };
  }
  
  const query = new URLSearchParams({ ...params, shop, token }).toString();
  try {
    const res = await fetch(`${appURL}/api/game?${query}`, {
      headers: {
        "X-Game-Hmac": hmac,
      },
    });
    const data = await res.json();
    return { ...data, status: res.status };
  } catch (error) {
    return {
      message: "Network error",
      error: error instanceof Error ? error.message : String(error),
      status: 500,
    };
  }
}

const getGameData = () => fetchGameAPI({ mode: "start" });
const startGameSession = () => fetchGameAPI({ mode: "play" });
const addPrizeWon = (prizeID: number) => fetchGameAPI({ prize: prizeID });

export { getGameData, startGameSession, addPrizeWon };
