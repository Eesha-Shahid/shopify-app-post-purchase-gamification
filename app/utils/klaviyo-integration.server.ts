import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY = Buffer.from(process.env.KLAVIYO_ENCRYPTION_KEY || "", "hex"); // 32 bytes, hex-encoded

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

export async function fetchKlaviyoAccountName(accessToken: string): Promise<string | null> {
  const response = await fetch("https://a.klaviyo.com/api/accounts/", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      revision: "2026-07-15",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    console.error("Failed to fetch Klaviyo account info", await response.text());
    return null;
  }

  const body = await response.json();
  // The accounts endpoint returns a list; a connected app only has
  // access to the one account it's authorized for.
  const account = body?.data?.[0];
  return account?.attributes?.contact_information?.organization_name ?? null;
}