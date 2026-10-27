import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import db from "app/db.server";
import { generateCodeVerifier, generateCodeChallenge, verifyConnectToken } from "app/utils/klaviyo-integration.server";
import { isFeatureEnabled } from "app/utils/feature-flag.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  const token = url.searchParams.get("token");

  if (!shop || !token || !verifyConnectToken(shop, token)) {
    return new Response("Invalid or expired connect request", { status: 403 });
  }

  const featureEnabled = await isFeatureEnabled("klaviyo", shop);
  if (!featureEnabled) {
    return new Response("This feature isn't available for your store yet", { status: 403 });
  }

  // Confirm this shop actually has a real, installed session before
  // proceeding — prevents this endpoint being hit with an arbitrary
  // shop param by anyone who guesses the URL shape.
  const existingSession = await db.session.findFirst({ where: { shop } });
  if (!existingSession) {
    return new Response("Shop not found or not installed", { status: 403 });
  }

  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);
  const state = crypto.randomUUID();

  await db.integrationOAuthState.create({
    data: {
      id: state,
      shop,
      provider: "KLAVIYO",
      codeVerifier,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });

  const authorizeUrl = new URL("https://www.klaviyo.com/oauth/authorize");
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", process.env.KLAVIYO_CLIENT_ID!);
  authorizeUrl.searchParams.set("redirect_uri", process.env.KLAVIYO_REDIRECT_URI!);
  authorizeUrl.searchParams.set(
    "scope",
    "accounts:read events:write profiles:read metrics:read flows:read",
  );
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");
  authorizeUrl.searchParams.set("code_challenge", codeChallenge);

  return redirect(authorizeUrl.toString());
};