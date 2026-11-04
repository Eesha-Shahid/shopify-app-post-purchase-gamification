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
  getShopDetails,
  initializeWebhooks,
  setAppBackendUrlMetafield,
} from "./api";
import { resolveAll, resolveEmailRecipient } from "./utils";
import { EmailJobData } from "redis/types";
import { emailQueue } from "redis/queue";
import { addContactToAudience } from "redis/api/resend/resend-audience.server";
import { error, log } from "./utils/logger";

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
      const ctx = "afterAuth";
      try {
        const [webhooksResponse, metafieldResponse] = await resolveAll([
          initializeWebhooks(admin),
          setAppBackendUrlMetafield(admin),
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
      } catch (err) {
        // resolveAll's Promise.all means a hard throw (not a Response-wrapped
        // error) from either call rejects the whole batch — catch here so a
        // single failure in this non-critical setup step never blocks auth
        // from completing for the merchant.
        error(ctx, "Unexpected error during post-auth setup", err);
      }

      // Install tracking — only run the welcome flow for a genuine new
      // install or a reinstall, never for a plain reauth/scope refresh
      // of a shop that's already active.
      try {
        const [shop] = await resolveAll([getShopDetails(admin)]);
        const shopData = shop.data ?? null;
        log(ctx, `Fetched shop details for ${session.shop}: ${JSON.stringify(shopData)}`);

        const email = shopData?.email ?? shopData?.contactEmail ?? null;
        const firstName = shopData?.billingAddress?.firstName ?? null;
        const lastName = shopData?.billingAddress?.lastName ?? null;
        log(ctx, `Shop details for ${session.shop}: email=${email}, firstName=${firstName}, lastName=${lastName}`);

        let claimedInstall = false;

        try {
          // Fresh install: this only succeeds if no row exists yet for this
          // shop — the unique constraint on `shop` makes it the atomic claim.
          await prisma.shopInstall.create({
            data: { shop: session.shop, email, firstName, lastName },
          });
          log(ctx, `Created new ShopInstall row for ${session.shop}`);
          claimedInstall = true;
        } catch (err: any) {
          if (err?.code !== "P2002") throw err; // not a duplicate-row error — rethrow

          // Row already exists. Only a genuine reinstall (previously uninstalled)
          // should re-trigger the welcome flow — claim it atomically so a second
          // concurrent afterAuth call for the same reinstall can't double-send.
          log(ctx, `ShopInstall row already exists for ${session.shop}, checking if it's a reinstall`);
          const claimed = await prisma.shopInstall.updateMany({
            where: { shop: session.shop, uninstalledAt: { not: null } },
            data: {
              installedAt: new Date(),
              uninstalledAt: null,
              email,
              firstName,
              lastName,
            },
          });
          claimedInstall = claimed.count === 1;
          log(ctx, `Reinstall check for ${session.shop}: claimedInstall=${claimedInstall}`);
        }

        if (claimedInstall && email) {
          const recipientEmail = resolveEmailRecipient(email);
          log(ctx, `Adding ${recipientEmail} to Resend audience for ${session.shop}`);

          await addContactToAudience(process.env.RESEND_WELCOME_AUDIENCE_ID!, {
            email: recipientEmail,
            firstName: firstName ?? undefined,
            lastName: lastName ?? undefined,
          });

          log(ctx, `Adding email job for ${session.shop}`);
          await emailQueue.add("app-welcome", {
            type: "app-welcome",
            recipient: { name: firstName ?? "there", email: recipientEmail },
            shop: session.shop,
          } as EmailJobData);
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
