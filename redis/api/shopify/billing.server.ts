import { APP_USAGE_RECORD_CREATE } from "./mutation";
import { ShopContext, ShopifyMutationError } from "app/definitions/types";
import { prepareSuccessResponse, prepareFailedResponse } from "app/utils";
import { convertCurrency } from "app/utils/currency";
import { HttpError } from "app/utils/error";
import {
  AWARD_APP_CREDIT,
  FIND_PARTNER_SHOP_ID,
  GET_ACTIVE_APP_SUBSCRIPTIONS,
  GET_ACTIVE_SUBSCRIPTION,
  GET_CURRENT_APP,
} from "./query";
import db from "app/db.server";
import { GET_USAGE_RECORD_AMOUNTS } from "app/api/shopify/query";
import { isDevelopmentStore } from "./shop.server";
import {
  APP_EVENTS_BASE_URL,
  APP_EVENTS_TOKEN_TTL_MS,
  SUBSCRIPTION_CHECK_TTL_MS,
} from "redis/utils/billing";
import { log } from "app/utils/logger";

type ActiveSubscriptionLineItem = {
  plan: {
    pricingDetails: {
      __typename: string;
      price: {
        currencyCode: string;
      };
    };
  };
};

type ActiveSubscription = {
  lineItems: ActiveSubscriptionLineItem[];
};

const findUsageLineItem = (activeSubscriptions: ActiveSubscription[]) => {
  for (const sub of activeSubscriptions) {
    const lineItem = sub.lineItems?.find(
      (li: ActiveSubscriptionLineItem) =>
        li.plan?.pricingDetails?.__typename === "AppUsagePricing",
    );
    if (lineItem) return lineItem;
  }
  return null;
};

const resolveUsageLineItem = async (context: ShopContext) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: GET_CURRENT_APP,
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to fetch current app installation from Shopify");
    }

    const { currentAppInstallation } = body.data;

    const usageLineItem = findUsageLineItem(
      currentAppInstallation.activeSubscriptions,
    );
    return prepareSuccessResponse(
      usageLineItem,
      usageLineItem ? "Found" : "Not found",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Resolve Usage Line Item");
  }
};

// TODO: revisit after App Pricing migration
const appUsageRecordCreate = async (
  context: ShopContext,
  usageLineItem: { id: string; currencyCode: string },
  order: {
    shopMoney: { amount: string; currencyCode: string };
    presentmentMoney: { amount: string; currencyCode: string };
  },
  description: string,
) => {
  try {
    const subscriptionLineItemId = usageLineItem.id;
    const subscriptionCurrency = usageLineItem.currencyCode;

    let baseAmount: number;
    let conversionNote = "";

    if (order.shopMoney.currencyCode === subscriptionCurrency) {
      baseAmount = Number(order.shopMoney.amount);
    } else if (order.presentmentMoney.currencyCode === subscriptionCurrency) {
      baseAmount = Number(order.presentmentMoney.amount);
    } else {
      // Neither order currency matches the subscription's billing currency.
      // Convert the shop's native amount to the subscription currency.
      const rawAmount = Number(order.shopMoney.amount);
      baseAmount = await convertCurrency(
        rawAmount,
        order.shopMoney.currencyCode,
        subscriptionCurrency,
      );
      conversionNote = ` (converted from ${rawAmount} ${order.shopMoney.currencyCode})`;
    }

    const amount = baseAmount * 0.019;
    const createResponse = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: APP_USAGE_RECORD_CREATE,
          variables: {
            subscriptionLineItemId,
            description: description + conversionNote,
            price: {
              amount: amount.toFixed(2),
              currencyCode: subscriptionCurrency,
            },
          },
        }),
      },
    );

    const body = await createResponse.json();
    if (!createResponse.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to fetch order from Shopify");
    }

    const { appUsageRecord, userErrors } = body.data.appUsageRecordCreate;

    if (userErrors.length > 0) {
      throw new HttpError(
        userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      {
        id: appUsageRecord.id,
        amount,
        currencyCode: subscriptionCurrency,
      },
      "App Usage Record Created Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Create App Usage Record");
  }
};

// ---------------------------------------------------------------------------
// Worker-safe variant of getUsageRecordAmounts — takes a plain ShopContext
// (shop + accessToken) instead of Remix's AdminApiContext, since this is
// called from updateOrderStatus inside a BullMQ worker, which has no
// `admin` GraphQL client available. Same query, different transport.
// ---------------------------------------------------------------------------
const getUsageRecordAmounts = async (
  context: ShopContext,
  chargeIDs: string[],
): Promise<Response> => {
  try {
    if (chargeIDs.length === 0) {
      return prepareSuccessResponse(
        {} as Record<string, number>,
        "No Charge IDs",
      );
    }

    const response = await fetch(
      `https://${context.shop}/admin/api/2026-04/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken!,
        },
        body: JSON.stringify({
          query: GET_USAGE_RECORD_AMOUNTS,
          variables: { ids: chargeIDs },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error(JSON.stringify(body.errors));
    }

    const amountById: Record<string, number> = {};
    for (const node of body.data?.nodes ?? []) {
      if (node?.id && node?.price?.amount != null) {
        amountById[node.id] = Number(node.price.amount);
      }
    }

    return prepareSuccessResponse(amountById, "Usage Record Amounts Fetched");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Usage Record Amounts");
  }
};

// ---------------------------------------------------------------------------
// Partner API plumbing for appCreditCreate — this mutation lives on the
// Partner API, not the shop's Admin API, so it's authenticated with the
// organization's Partner API token (View financials scope) rather than
// context.accessToken.
// ---------------------------------------------------------------------------
const partnerFetch = async (
  query: string,
  variables: Record<string, unknown>,
) => {
  const response = await fetch(
    `https://partners.shopify.com/${process.env.SHOPIFY_PARTNER_ORGANIZATION_ID}/api/2026-10/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": process.env.SHOPIFY_PARTNER_API_TOKEN!,
      },
      body: JSON.stringify({ query, variables }),
    },
  );
  const json = await response.json();
  if (json.errors) {
    throw new HttpError(`Partner API error: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
};

// Resolves a myshopify domain to its Partner API shop GID, caching the
// result on the Shop table so this only happens once per shop, not once
// per refund/cancellation.
const resolvePartnerShopId = async (shopDomain: string): Promise<string> => {
  const cached = await db.shop.findUnique({ where: { domain: shopDomain } });
  if (cached?.partnerShopId) return cached.partnerShopId;

  let after: string | null = null;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const data = await partnerFetch(FIND_PARTNER_SHOP_ID, {
      appId: process.env.SHOPIFY_PARTNER_APP_ID,
      after,
    });

    const edges = data.app.events.edges;
    const match = edges.find(
      (e: { node: { shop?: { myshopifyDomain?: string; id?: string } } }) =>
        e.node.shop?.myshopifyDomain === shopDomain,
    );

    if (match) {
      await db.shop.upsert({
        where: { domain: shopDomain },
        update: { partnerShopId: match.node.shop.id },
        create: { domain: shopDomain, partnerShopId: match.node.shop.id },
      });
      return match.node.shop.id;
    }

    if (!data.app.events.pageInfo.hasNextPage || edges.length === 0) {
      throw new HttpError(
        `Could not resolve Partner shop ID for ${shopDomain}`,
      );
    }

    // No endCursor on pageInfo — use the last edge's own cursor instead.
    after = edges[edges.length - 1].cursor;
  }
};

// Issues an app credit for a given shop via the Partner API.
const appCreditCreate = async (
  context: ShopContext,
  description: string,
  amount: number,
  currencyCode: string,
) => {
  const shopId = await resolvePartnerShopId(context.shop);
  const isTest = await isDevelopmentStore(context);

  const data = await partnerFetch(AWARD_APP_CREDIT, {
    appId: process.env.SHOPIFY_PARTNER_APP_ID,
    shopId,
    amount: { amount: amount.toFixed(2), currencyCode },
    description,
    test: isTest,
  });

  const errors = data?.appCreditCreate?.userErrors;
  if (errors?.length) {
    throw new HttpError(`appCreditCreate failed: ${JSON.stringify(errors)}`);
  }

  return data?.appCreditCreate?.appCredit;
};

// activeSubscription needs the plain Admin API shop GID (gid://shopify/Shop/...),
// a different GID namespace than resolvePartnerShopId's Partner-API-scoped one.
const resolveAdminShopGID = async (
  shopDomain: string,
  accessToken: string,
): Promise<string> => {
  const cached = await db.shop.findUnique({ where: { domain: shopDomain } });
  if (cached?.adminShopGID) return cached.adminShopGID;

  const response = await fetch(
    `https://${shopDomain}/admin/api/2025-10/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify({ query: `{ shop { id } }` }),
    },
  );
  const body = await response.json();
  if (!response.ok || body.errors) {
    throw new HttpError(
      `Failed to resolve admin shop GID: ${JSON.stringify(body.errors ?? body)}`,
    );
  }
  const adminShopGID = body.data.shop.id;

  await db.shop.upsert({
    where: { domain: shopDomain },
    update: { adminShopGID },
    create: { domain: shopDomain, adminShopGID },
  });
  return adminShopGID;
};

let cachedAdminAppGID: string | null = null;

// activeSubscription also needs the Admin API's app GID (gid://shopify/App/...),
// not SHOPIFY_PARTNER_APP_ID (which is Partner-API-scoped, fine for
// appCreditCreate/resolvePartnerShopId but wrong here, same namespace
// mismatch as the shop GID above).
const resolveAdminAppGID = async (
  shopDomain: string,
  accessToken: string,
): Promise<string> => {
  if (cachedAdminAppGID) return cachedAdminAppGID;

  const response = await fetch(
    `https://${shopDomain}/admin/api/2025-10/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify({
        query: `{ currentAppInstallation { app { id } } }`,
      }),
    },
  );
  const body = await response.json();
  if (!response.ok || body.errors) {
    throw new HttpError(
      `Failed to resolve admin app GID: ${JSON.stringify(body.errors ?? body)}`,
    );
  }
  const appGID: string = body.data.currentAppInstallation.app.id;
  cachedAdminAppGID = appGID;
  return appGID;
};

// Guards against a dev-store test subscription staying "active" after the
// store converts to a real paid plan (Shopify's own docs don't guarantee
// this never happens, this is the condition we're protecting against). The
// Partner API's activeSubscription query (used below) doesn't expose a
// `test` field at all, so this checks the Admin API's currentAppInstallation
// directly, which does. Throws on verification failure rather than
// defaulting to a result, the caller's own catch block falls back to the
// last cached subscription status instead of silently granting access.
const hasLiveActiveSubscription = async (
  shopDomain: string,
  accessToken: string,
): Promise<boolean> => {
  const response = await fetch(
    `https://${shopDomain}/admin/api/2026-04/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify({ query: GET_ACTIVE_APP_SUBSCRIPTIONS }),
    },
  );
  const body = await response.json();
  if (
    !response.ok ||
    body.errors?.length ||
    !body.data?.currentAppInstallation
  ) {
    throw new Error(
      `Unable to verify app subscription for ${shopDomain}: ${JSON.stringify(body.errors ?? body)}`,
    );
  }
  const subs = body.data.currentAppInstallation.activeSubscriptions;
  return subs.some(
    (s: { status: string; test: boolean }) =>
      s.status === "ACTIVE" && s.test === false,
  );
};

const checkActiveSubscription = async (
  shopDomain: string,
  accessToken: string,
): Promise<boolean> => {
  const ctx = "billing.server.ts | " + shopDomain;
  const shopRecord = await db.shop.findUnique({
    where: { domain: shopDomain },
  });
  // Only trust the cache for a positive result. A cached "false" right after
  // a merchant approves a plan is exactly the stale state that caused the
  // first order/upsell after install to silently skip usage charges and
  // upsell eligibility — it must always be re-verified live. A cached
  // "true" is stable enough to trust for the TTL window.
  const isFresh =
    shopRecord?.hasActiveSubscription === true &&
    shopRecord?.subscriptionCheckedAt != null &&
    Date.now() - shopRecord.subscriptionCheckedAt.getTime() <
      SUBSCRIPTION_CHECK_TTL_MS;

  log(ctx, "Testing subscription status", {
    isFresh,
    lastChecked: shopRecord?.subscriptionCheckedAt,
  });

  if (isFresh) return shopRecord!.hasActiveSubscription;

  try {
    const shopId = await resolveAdminShopGID(shopDomain, accessToken);
    const appId = await resolveAdminAppGID(shopDomain, accessToken);
    log(ctx, "Checking active subscription via Partner API", { appId, shopId });
    const data = await partnerFetch(GET_ACTIVE_SUBSCRIPTION, {
      appId,
      shopId,
    });
    log(ctx, "Raw activeSubscription response", {
      activeSubscription: data?.activeSubscription,
    });
    let hasActiveSubscription = data?.activeSubscription != null;

    if (!hasActiveSubscription) {
      hasActiveSubscription = await checkLegacyActiveSubscription(
        shopDomain,
        accessToken,
      );
      log(
        ctx,
        "Partner API had no managed pricing contract, fell back to legacy Billing API check",
        {
          hasActiveSubscription,
        },
      );
    }

    if (hasActiveSubscription) {
      const isDevStoreNow = await isDevelopmentStore({
        shop: shopDomain,
        accessToken,
      });
      if (!isDevStoreNow) {
        hasActiveSubscription = await hasLiveActiveSubscription(
          shopDomain,
          accessToken,
        );
        log(
          ctx,
          "Verified live (non-test) subscription status for non-dev store",
          {
            shopDomain,
            hasActiveSubscription,
          },
        );
      }
    }

    await db.shop.update({
      where: { domain: shopDomain },
      data: { hasActiveSubscription, subscriptionCheckedAt: new Date() },
    });
    log(ctx, "Active subscription check complete", {
      hasActiveSubscription,
      subscriptionCheckedAt: new Date(),
    });
    return hasActiveSubscription;
  } catch (error) {
    console.error(
      `Failed to check active subscription for ${shopDomain}:`,
      error,
    );
    return shopRecord?.hasActiveSubscription ?? false;
  }
};

let cachedAppEventsToken: { token: string; expiresAt: number } | null = null;

const getAppEventsAccessToken = async (): Promise<string> => {
  if (cachedAppEventsToken && Date.now() < cachedAppEventsToken.expiresAt) {
    return cachedAppEventsToken.token;
  }
  const response = await fetch("https://api.shopify.com/auth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.SHOPIFY_API_KEY,
      client_secret: process.env.SHOPIFY_API_SECRET,
      grant_type: "client_credentials",
    }),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new HttpError(
      `Failed to get App Events access token: ${JSON.stringify(body)}`,
      response.status,
    );
  }
  cachedAppEventsToken = {
    token: body.access_token,
    expiresAt: Date.now() + APP_EVENTS_TOKEN_TTL_MS,
  };
  return cachedAppEventsToken.token;
};

const reportUsageEvent = async (
  shopDomain: string,
  accessToken: string,
  orderID: string,
  editID: string | null,
  amount: number,
  currencyCode: string,
): Promise<{ idempotencyKey: string; usdAmount: number }> => {
  if (amount <= 0) {
    throw new Error(`reportUsageEvent received non-positive amount: ${amount}`);
  }

  // App Events usage pricing is USD-only — convert instead of rejecting,
  // same pattern appUsageRecordCreate already uses for cross-currency orders.
  let usdAmount = amount;
  if (currencyCode !== "USD") {
    usdAmount = await convertCurrency(amount, currencyCode, "USD");
  }

  const shopId = await resolveAdminShopGID(shopDomain, accessToken);
  const token = await getAppEventsAccessToken();
  const idempotencyKey = editID
    ? `usage_${orderID}_edit_${editID}`
    : `usage_${orderID}`;
  const response = await fetch(APP_EVENTS_BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      shop_id: shopId,
      event_handle: process.env.SHOPIFY_USAGE_EVENT_HANDLE,
      timestamp: new Date().toISOString(),
      idempotency_key: idempotencyKey,
      attributes: { value: usdAmount.toFixed(2) },
    }),
  });

  if (response.status === 409) {
    throw new HttpError(
      "App Events usage report still processing (409), retry later",
      409,
    );
  }

  const body = await response.json();
  if (!response.ok && response.status !== 200) {
    throw new HttpError(
      `App Events usage report failed: ${JSON.stringify(body)}`,
      response.status,
    );
  }
  return { idempotencyKey, usdAmount };
};

// Whether Shopify will actually bill a usage event sent for this shop right
// now. Call it right before reportUsageEvent, so we never record a charge in
// our own DB that Shopify doesn't collect. A recorded charge is what lets a
// later refund or cancellation earn an app credit, so recording one that was
// never billed hands the merchant free credit.
//
// - "trial": no billing cycle is open (Shopify returns currentBillingCycle
//   null during a trial; usage sent then comes back PERIOD_CLOSED), or
//   trialEndsAt is still in the future. The second check is a safeguard in
//   case Shopify ever returns both.
// - "no_usage_pricing": the shop's plan has no usage meter for the event we
//   send (SHOPIFY_USAGE_EVENT_HANDLE), e.g. the Free plan. Shopify accepts
//   such an event but marks it non-billable.
// - "billable": the event will be billed.
//
// Shops on a legacy Billing API usage subscription never get here: they're
// charged with appUsageRecordCreate before the App Pricing path runs.
type UsageBillingStatus = "billable" | "trial" | "no_usage_pricing";

const getUsageBillingStatus = async (
  shopDomain: string,
  accessToken: string,
): Promise<UsageBillingStatus> => {
  const ctx = "billing.server.ts | " + shopDomain;
  const shopId = await resolveAdminShopGID(shopDomain, accessToken);
  const appId = await resolveAdminAppGID(shopDomain, accessToken);
  const data = await partnerFetch(GET_ACTIVE_SUBSCRIPTION, { appId, shopId });
  const subscription = data?.activeSubscription;

  const trialEndsAt = subscription?.trialEndsAt
    ? new Date(subscription.trialEndsAt)
    : null;
  if (trialEndsAt && trialEndsAt.getTime() > Date.now()) {
    log(ctx, "Subscription is still in its trial", {
      trialEndsAt: subscription.trialEndsAt,
      hasBillingCycle: subscription.currentBillingCycle != null,
    });
    return "trial";
  }

  if (subscription?.currentBillingCycle == null) return "trial";

  // A plan with usage pricing lists its usage meter as one of the
  // subscription's items, under the meter's handle.
  const usageEventHandle = process.env.SHOPIFY_USAGE_EVENT_HANDLE;
  const itemHandles: Array<string | null> = (
    (subscription.items as Array<{ handle?: string | null }>) ?? []
  ).map((item) => item.handle ?? null);

  if (!usageEventHandle || !itemHandles.includes(usageEventHandle)) {
    log(ctx, "Shop's plan has no usage meter for our usage event", {
      usageEventHandle,
      itemHandles,
    });
    return "no_usage_pricing";
  }

  return "billable";
};

// v241 (#136, released 2026-12-11 10:20 UTC) started checking
// getUsageBillingStatus before recording an App Events charge. Before that, a
// charge was recorded for any shop with an open billing cycle, including
// shops on the Free plan, whose plan has no usage meter, so Shopify never
// billed it. Charges on orders created after this were verified when they
// were recorded. (A few minutes of margin for the rollout.)
const USAGE_BILLING_VERIFIED_SINCE = new Date("2026-12-11T10:30:00Z");

// Whether the App Events usage charges recorded on an order were actually
// billed, so a refund or cancellation may credit them back. Only orders from
// before USAGE_BILLING_VERIFIED_SINCE are looked up; Shopify has no read-back
// for App Events charges, so this checks the shop's subscription now: a
// trial that ended after the order was placed, or a plan without our usage
// meter, means the charge was never billed. It assumes the shop hasn't
// changed plan since the order, which is the common case for orders this old.
const wereAppEventsChargesBilled = async (
  shopDomain: string,
  accessToken: string,
  orderCreatedAt: Date,
): Promise<{ billed: boolean; reason: string }> => {
  if (orderCreatedAt >= USAGE_BILLING_VERIFIED_SINCE) {
    return { billed: true, reason: "verified as billable when it was charged" };
  }

  const shopId = await resolveAdminShopGID(shopDomain, accessToken);
  const appId = await resolveAdminAppGID(shopDomain, accessToken);
  const data = await partnerFetch(GET_ACTIVE_SUBSCRIPTION, { appId, shopId });
  const subscription = data?.activeSubscription;

  // No App Pricing subscription now: nothing to check against, and with no
  // billing currency the credit is skipped later anyway.
  if (!subscription) {
    return { billed: true, reason: "no App Pricing subscription to check" };
  }

  const trialEndsAt = subscription.trialEndsAt
    ? new Date(subscription.trialEndsAt)
    : null;
  if (trialEndsAt && orderCreatedAt < trialEndsAt) {
    return {
      billed: false,
      reason: `order placed during the trial (ends ${subscription.trialEndsAt})`,
    };
  }

  const usageEventHandle = process.env.SHOPIFY_USAGE_EVENT_HANDLE;
  const itemHandles: Array<string | null> = (
    (subscription.items as Array<{ handle?: string | null }>) ?? []
  ).map((item) => item.handle ?? null);
  if (!usageEventHandle || !itemHandles.includes(usageEventHandle)) {
    return { billed: false, reason: "the shop's plan has no usage meter" };
  }

  return { billed: true, reason: "the shop's plan bills usage" };
};

// activeSubscription on the Partner API only returns non-null once a shop
// has an active Shopify App Pricing (managed pricing) contract — it's null
// for every shop still on the legacy Billing API, even one with a
// perfectly valid, paying subscription there. Moves to App Pricing take
// effect at each shop's own next billing cycle (scheduled, not immediate),
// so until every shop has actually migrated, this fallback is what keeps
// existing merchants from being locked out.
const checkLegacyActiveSubscription = async (
  shopDomain: string,
  accessToken: string,
): Promise<boolean> => {
  try {
    const response = await fetch(
      `https://${shopDomain}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": accessToken,
        },
        body: JSON.stringify({ query: GET_CURRENT_APP }),
      },
    );
    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error(
        `Legacy subscription check failed for ${shopDomain}:`,
        body.errors ?? body,
      );
      return false;
    }
    const activeSubscriptions =
      body.data?.currentAppInstallation?.activeSubscriptions ?? [];
    return activeSubscriptions.length > 0;
  } catch (error) {
    console.error(`Legacy subscription check threw for ${shopDomain}:`, error);
    return false;
  }
};

export {
  resolveUsageLineItem,
  appUsageRecordCreate,
  getUsageRecordAmounts,
  appCreditCreate,
  checkActiveSubscription,
  reportUsageEvent,
  getUsageBillingStatus,
  wereAppEventsChargesBilled,
  checkLegacyActiveSubscription,
};
