import { extractHmac, extractShop, extractToken } from "@src/utils";

const token = extractToken() ?? "";
const hmac = extractHmac() ?? "";
const shop = extractShop() ?? "";
const appURL = import.meta.env.VITE_SHOPIFY_APP_URL ?? "";

async function fetchGameAPI(
  path: "start" | "play" | "claim",
  params: Record<string, string | number> = {},
  body?: unknown,
) {
  if (!appURL) {
    return {
      error:
        "The game service is currently unavailable. Please try again later.",
      message: "Network error",
      status: 503,
    };
  }

  if (!token || !hmac || !shop) {
    return {
      error: "Unauthorized access.",
      message: "Missing authentication credentials.",
      status: 401,
    };
  }

  const query = new URLSearchParams({
    shop,
    token,
    ...params,
  }).toString();

  try {
    const res = await fetch(`${appURL}/api/game/${path}?${query}`, {
      method: path === "start" ? "GET" : "POST",
      headers: {
        "X-Game-Hmac": hmac,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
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

const getGameData = (sessionId: string | null) => fetchGameAPI("start", { sessionId: sessionId ?? "null" });
const startGameSession = () => fetchGameAPI("play");
const claimGamePrize = (sessionId: string, gameType: number) =>
  fetchGameAPI("claim", {}, { sessionId, gameType });

export { getGameData, startGameSession, claimGamePrize };
