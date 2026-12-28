import { createHmac, timingSafeEqual } from "crypto";

// Verifies a Shopify webhook's signature WITHOUT loading (or renewing) the
// store's session, unlike authenticate.webhook. For handlers that never call
// Shopify, such as app/uninstalled, where the token may already be dead.
export async function verifyWebhookSignature(request: Request) {
  if (request.method !== "POST") {
    throw new Response("Method Not Allowed", { status: 405 });
  }

  const secret = process.env.SHOPIFY_API_SECRET;
  const hmacHeader = request.headers.get("X-Shopify-Hmac-Sha256");
  const rawBody = await request.text();

  if (!secret || !hmacHeader) {
    throw new Response("Unauthorized", { status: 401 });
  }

  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest();
  const received = Buffer.from(hmacHeader, "base64");
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    throw new Response("Unauthorized", { status: 401 });
  }

  const shop = request.headers.get("X-Shopify-Shop-Domain");
  const topic = request.headers.get("X-Shopify-Topic");
  if (!shop || !topic) {
    throw new Response("Bad Request", { status: 400 });
  }

  let payload: unknown = null;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    // keep null; the signature already passed
  }

  return {
    shop,
    topic,
    webhookId: request.headers.get("X-Shopify-Webhook-Id") ?? undefined,
    payload,
  };
}