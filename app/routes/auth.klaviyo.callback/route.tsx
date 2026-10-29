import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import db from "app/db.server";
import { encrypt } from "app/utils/klaviyo-integration.server";
import { fetchKlaviyoAccountInfo, seedKlaviyoMetrics } from "app/api";
import { isFeatureEnabled } from "app/utils/feature-flag.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");

    console.log("[klaviyo callback] hit, code present:", !!code, "state:", state);

    if (!code || !state) {
      return new Response("Missing code or state", { status: 400 });
    }

    const stateRow = await db.integrationOAuthState.findUnique({ where: { id: state } });
    console.log("[klaviyo callback] stateRow found:", !!stateRow);

    if (!stateRow || stateRow.expiresAt < new Date()) {
      return new Response("Invalid or expired state", { status: 400 });
    }

    const featureEnabled = await isFeatureEnabled("klaviyo", stateRow.shop);
    if (!featureEnabled) {
      await db.integrationOAuthState.delete({ where: { id: state } });
      return new Response("This feature is no longer available for your store", { status: 403 });
    }

    await db.integrationOAuthState.delete({ where: { id: state } });

    const basicAuth = Buffer.from(
      `${process.env.KLAVIYO_CLIENT_ID}:${process.env.KLAVIYO_CLIENT_SECRET}`,
    ).toString("base64");

    console.log("[klaviyo callback] client id present:", !!process.env.KLAVIYO_CLIENT_ID);
    console.log("[klaviyo callback] client secret present:", !!process.env.KLAVIYO_CLIENT_SECRET);
    console.log("[klaviyo callback] redirect uri:", process.env.KLAVIYO_REDIRECT_URI);

    const tokenResponse = await fetch("https://a.klaviyo.com/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: stateRow.codeVerifier,
        redirect_uri: process.env.KLAVIYO_REDIRECT_URI!,
      }),
    });

    console.log("[klaviyo callback] token response status:", tokenResponse.status);

    if (!tokenResponse.ok) {
      const errorBody = await tokenResponse.text();
      console.error("[klaviyo callback] token exchange failed:", errorBody);
      return new Response("Failed to connect Klaviyo", { status: 500 });
    }

    const tokens = await tokenResponse.json();
    console.log("[klaviyo callback] got tokens, keys:", Object.keys(tokens));
    console.log("[klaviyo callback] access token:", tokens.access_token);

    const accountInfo = await fetchKlaviyoAccountInfo(tokens.access_token);

    await db.integration.upsert({
      where: { shop_provider: { shop: stateRow.shop, provider: "KLAVIYO" } },
      create: {
        shop: stateRow.shop,
        provider: "KLAVIYO",
        accessTokenEncrypted: encrypt(tokens.access_token),
        refreshTokenEncrypted: encrypt(tokens.refresh_token),
        metadata: { accountInfo },
      },
      update: {
        accessTokenEncrypted: encrypt(tokens.access_token),
        refreshTokenEncrypted: encrypt(tokens.refresh_token),
        metadata: { accountInfo },
      },
    });

    // Fire placeholder events so both metrics exist immediately, so the
    // merchant can select them as flow triggers right away instead of
    // waiting for a real order or prize win.
    await seedKlaviyoMetrics(tokens.access_token);
  
    // Send the browser back into the embedded app. Shopify's admin will
    // reload it inside the iframe correctly from this top-level URL.
    const shopSubdomain = stateRow.shop.replace(".myshopify.com", "");
    return redirect(
      `https://admin.shopify.com/store/${shopSubdomain}/apps/shopxr-gamification-staging/app/integrations`,
    );
  } catch (err) {
    console.error("[klaviyo callback] loader threw:", err);
    throw err;
  }
};