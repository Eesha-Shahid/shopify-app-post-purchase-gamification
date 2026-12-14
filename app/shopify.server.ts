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
import {
  initializeWebhooks,
  setAppBackendUrlMetafield,
  upsertShopOnInstall,
} from "./api";
import { resolveAll, resolveEmailRecipient } from "./utils";
import {
  removeContactFromSegment,
  sendResendEvent,
  setContactLifecycleStatus,
} from "redis/api/resend/resend-audience.server";
import { error, log } from "./utils/logger";

const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.October25,
  polarisUrl: "https://cdn.shopify.com/shopifycloud/polaris-1.js",
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  billing: {
    [PlanType.UsagePlan]: {
      trialDays: 30, // fallback only — real value passed per-request at each call site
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
    afterAuth: async ({ session, admin }) => {
      const ctx = "afterAuth";
      try {
        const [webhooksResponse, metafieldResponse, shopInfoResponse] =
          await resolveAll([
            initializeWebhooks(admin),
            setAppBackendUrlMetafield(admin),
            upsertShopOnInstall(admin, session.shop),
          ]);

        if (webhooksResponse.error) {
          error(ctx, "Failed to initialize webhooks", webhooksResponse.error);
        }
        if (metafieldResponse.error) {
          error(
            ctx,
            "Failed to set app_backend_url metafield",
            metafieldResponse.error,
          );
        }
        if (shopInfoResponse.error) {
          console.error(
            "[afterAuth] Failed to sync shop info",
            shopInfoResponse.error,
          );
        }

        // Only run the welcome flow for a genuine new
        // install or a reinstall, never for a plain reauth/scope refresh
        // of a shop that's already active.
        const isProduction = process.env.NODE_ENV === "production";
        const installEventName = isProduction
          ? "shop_installed"
          : "shop_installed_staging";

        const shopInfo = shopInfoResponse.data;
        if (shopInfo?.claimedInstall && shopInfo.contactEmail) {
          const recipientEmail = resolveEmailRecipient(shopInfo.contactEmail);
          log(
            ctx,
            `Sending ${installEventName} event to Resend for ${session.shop}`,
          );

          await sendResendEvent(installEventName, {
            email: recipientEmail,
            shop: session.shop,
            firstName: shopInfo?.firstName ?? "there",
          });

          // Segment removal act on real Resend contacts/audiences
          // - production only
          if (isProduction) {
            await removeContactFromSegment(
              process.env.RESEND_CHURNED_AUDIENCE_ID!,
              recipientEmail,
            );
          }
          await setContactLifecycleStatus(recipientEmail, "installed");
        }
      } catch (err) {
        // resolveAll's Promise.all means a hard throw (not a Response-wrapped
        // error) from either call rejects the whole batch — catch here so a
        // single failure in this non-critical setup step never blocks auth
        // from completing for the merchant.
        error(ctx, "Unexpected error during post-auth setup", err);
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
