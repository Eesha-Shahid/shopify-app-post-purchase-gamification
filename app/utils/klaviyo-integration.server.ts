import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY = Buffer.from(process.env.KLAVIYO_ENCRYPTION_KEY || "", "hex"); // 32 bytes, hex-encoded

export interface KlaviyoEventPayload {
  eventName: "Credits Earned" | "Prize Won";
  email: string;
  properties: Record<string, unknown>;
  profileProperties?: Record<string, unknown>;
  uniqueId: string;
}

if (KEY.length !== 32) {
  throw new Error(
    "KLAVIYO_ENCRYPTION_KEY must be a 64-character hex string (32 bytes). Generate one with: openssl rand -hex 32",
  );
}

export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // Store iv + authTag + ciphertext together, base64, so it's one string in the DB
  return Buffer.concat([iv, authTag, encrypted]).toString("base64");
}

export function decrypt(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, 12);
  const authTag = buf.subarray(12, 28);
  const encrypted = buf.subarray(28);
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

export function generateCodeVerifier(): string {
  return crypto.randomBytes(64).toString("base64url").slice(0, 128);
}

export function generateCodeChallenge(verifier: string): string {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

export function signConnectToken(shop: string): string {
  const ts = Date.now().toString();
  const sig = crypto
    .createHmac("sha256", process.env.SHOPIFY_API_SECRET!)
    .update(`${shop}.${ts}`)
    .digest("hex");
  return `${ts}.${sig}`;
}

export function verifyConnectToken(shop: string, token: string, maxAgeMs = 30 * 60 * 1000): boolean {
  const [ts, sig] = token.split(".");
  if (!ts || !sig) return false;
  if (Date.now() - Number(ts) > maxAgeMs) return false;

  const expected = crypto
    .createHmac("sha256", process.env.SHOPIFY_API_SECRET!)
    .update(`${shop}.${ts}`)
    .digest("hex");

  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export const EVENT_TO_PREFERENCE_KEY: Record<KlaviyoEventPayload["eventName"], string> = {
  "Credits Earned": "credits_earned",
  "Prize Won": "prize_won",
};