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
import { getShopDetails, initializeWebhooks, setAppBackendUrlMetafield } from "./api";
import { resolveAll } from "./utils";
import { EmailJobData } from "redis/types";
import { emailQueue } from "redis/queue";
import { addContactToAudience } from "redis/api/resend/resend-audience.server";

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

      // Install tracking — only run the welcome flow for a genuine new
      // install or a reinstall, never for a plain reauth/scope refresh
      // of a shop that's already active.
      try {
        const existing = await prisma.shopInstall.findUnique({
          where: { shop: session.shop },
        });
        const isNewOrReinstall = !existing || existing.uninstalledAt !== null;

        if (isNewOrReinstall) {
          const [ shop ] = await resolveAll([ getShopDetails(admin) ]);
          const shopData = shop.data ?? null;

          const email = shopData?.email ?? shopData?.contactEmail ?? null;
          const firstName = shopData?.billingAddress?.firstName ?? null;
          const lastName = shopData?.billingAddress?.lastName ?? null;

          await prisma.shopInstall.upsert({
            where: { shop: session.shop },
            update: { installedAt: new Date(), uninstalledAt: null, email, firstName, lastName },
            create: { shop: session.shop, email, firstName, lastName },
          });

          if (email) {
            await addContactToAudience(process.env.RESEND_WELCOME_AUDIENCE_ID!, {
              email,
              firstName: firstName ?? undefined,
              lastName: lastName ?? undefined,
            });

            await emailQueue.add("app-welcome", {
              type: "app-welcome",
              recipient: { name: firstName ?? "there", email },
              shop: session.shop,
            } as EmailJobData);
          }
        }
      } catch (err) {
        console.error("[afterAuth] Failed to process install tracking", err);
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
