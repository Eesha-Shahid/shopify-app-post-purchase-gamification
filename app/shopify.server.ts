import "@shopify/shopify-app-react-router/adapters/node";
import {
  ApiVersion,
  AppDistribution,
  BillingInterval,
  shopifyApp,
} from "@shopify/shopify-app-react-router/server";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
import prisma from "./db.server";
import { PlanType } from "app/constants/enums";
import { initializeWebhooks, setAppBackendUrlMetafield } from "./api";
import { resolveAll } from "./utils";

const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.October25,
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  billing: {
    [PlanType.UsagePlan]: {
      trialDays: 7, // fallback only — real value passed per-request at each call site
      lineItems: [
        {
          amount: 1,
          currencyCode: "USD",
          interval: BillingInterval.Every30Days,
        },
        {
          amount: 100000,
          currencyCode: "USD",
          interval: BillingInterval.Usage,
          terms: "1.9% of the total amount",
        },
      ],
    },
  },
  future: {
    expiringOfflineAccessTokens: true,
  },
  hooks: {
    afterAuth: async ({ admin, session }) => {
      try {
        // Start the trial clock on this shop's very first auth, and never
        // touch it again afterwards. Because `update` is empty, a
        // reinstall (which re-runs afterAuth) leaves an existing
        // trialEndsAt completely untouched — this is what makes the
        // trial continue from the original install instead of resetting.
        await prisma.shop.upsert({
          where: { domain: session.shop },
          update: {},
          create: {
            domain: session.shop,
            trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
      } catch (err) {
        console.error("[afterAuth] Failed to upsert Shop trial window", err);
      }

      try {
        const [webhooksResponse, metafieldResponse] = await resolveAll([
          initializeWebhooks(admin),
          setAppBackendUrlMetafield(admin),
        ]);

        if (webhooksResponse.error) {
          console.error(
            "[afterAuth] Failed to initialize webhooks",
            webhooksResponse.error,
          );
        }
        if (metafieldResponse.error) {
          console.error(
            "[afterAuth] Failed to set app_backend_url metafield",
            metafieldResponse.error,
          );
        }
      } catch (err) {
        // resolveAll's Promise.all means a hard throw (not a Response-wrapped
        // error) from either call rejects the whole batch — catch here so a
        // single failure in this non-critical setup step never blocks auth
        // from completing for the merchant.
        console.error(
          "[afterAuth] Unexpected error during post-auth setup",
          err,
        );
      }
    },
  },
  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

export default shopify;
export const apiVersion = ApiVersion.January25;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;
