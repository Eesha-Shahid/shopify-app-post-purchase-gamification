import db from "app/db.server";
import {
  decrypt,
  encrypt,
  EVENT_TO_PREFERENCE_KEY,
  KlaviyoEventPayload,
} from "app/utils/klaviyo-integration.server";
import { KlaviyoFlowTrigger } from "app/utils";
import { isFeatureEnabled } from "app/utils/feature-flag.server";

const KLAVIYO_ENDPOINT = "https://a.klaviyo.com";
const SETUP_PROFILE_EMAIL =
  process.env.KLAVIYO_SETUP_PROFILE_EMAIL || "info@shopxr.org";

async function seedKlaviyoMetrics(accessToken: string): Promise<void> {
  const seedEvents = [
    {
      metric: "Credits Earned",
      properties: {
        "Order ID": "setup-000",
        "Order Number": "0000",
        "Order Amount": 0,
        "New Balance": 0,
        "Store Name": "Your Store",
        "Game Link": "https://example.com",
      },
    },
    {
      metric: "Prize Won",
      properties: {
        "Prize Type": 1,
        "Prize Name": "Sample Prize",
        "Prize Message": null,
        "Default Message": "Congratulations! You've won a free coupon code",
        "Discount Code": "SAMPLE10",
        "Order Number": "0000",
      },
    },
  ];

  for (const seed of seedEvents) {
    const payload = {
      data: {
        type: "event",
        attributes: {
          properties: seed.properties,
          time: new Date().toISOString(),
          // Fixed, not random — Klaviyo dedupes on unique_id per profile
          // + metric, so calling this again on a reconnect is harmless
          // and won't create duplicate placeholder events.
          unique_id: `setup-${seed.metric.toLowerCase().replace(/\s+/g, "-")}`,
          // This is a setup artifact, not a real customer action — it
          // should create the metric and show up in reporting, but
          // must never trigger a live flow, even if one already exists
          // for this metric by the time the seed event is sent.
          backfill: true,
          metric: {
            data: { type: "metric", attributes: { name: seed.metric } },
          },
          profile: {
            data: {
              type: "profile",
              attributes: { email: SETUP_PROFILE_EMAIL },
            },
          },
        },
      },
    };

    try {
      const response = await fetch("https://a.klaviyo.com/api/events/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          revision: "2026-07-15",
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        console.error(
          `[klaviyo] Seed event failed for ${seed.metric}:`,
          await response.text(),
        );
      }
    } catch (err) {
      console.error(
        `[klaviyo] Seed event request failed for ${seed.metric}:`,
        err,
      );
      // Non-fatal — a merchant can still connect even if this fails;
      // metrics will just appear once a real event fires instead.
    }
  }
}

async function fetchKlaviyoAccountInfo(accessToken: string): Promise<{
  organizationName: string | null;
  contactName: string | null;
  contactEmail: string | null;
  websiteUrl: string | null;
}> {
  const response = await fetch("https://a.klaviyo.com/api/accounts/", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      revision: "2026-07-15",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    console.error(
      "[klaviyo] Failed to fetch account info:",
      await response.text(),
    );
    return {
      organizationName: null,
      contactName: null,
      contactEmail: null,
      websiteUrl: null,
    };
  }

  const body = await response.json();
  const contact = body?.data?.[0]?.attributes?.contact_information;

  return {
    organizationName: contact?.organization_name ?? null,
    contactName: contact?.default_sender_name ?? null,
    contactEmail: contact?.default_sender_email ?? null,
    websiteUrl: contact?.website_url ?? null,
  };
}

async function getValidAccessToken(shop: string): Promise<string | null> {
  const integration = await db.integration.findUnique({
    where: { shop_provider: { shop, provider: "KLAVIYO" } },
  });

  if (!integration) return null;

  // We don't currently store the access token's expiry timestamp, so
  // rather than tracking that separately, just always refresh first.
  // Klaviyo access tokens live ~1 hour; refreshing proactively on every
  // event send is simpler and safer than trying to predict expiry drift,
  // at the cost of one extra HTTP call per event.
  const refreshToken = decrypt(integration.refreshTokenEncrypted!);

  const basicAuth = Buffer.from(
    `${process.env.KLAVIYO_CLIENT_ID}:${process.env.KLAVIYO_CLIENT_SECRET}`,
  ).toString("base64");

  const response = await fetch(`${KLAVIYO_ENDPOINT}/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    console.error(
      `[klaviyo] Token refresh failed for ${shop}:`,
      await response.text(),
    );
    return null;
  }

  const tokens = await response.json();

  // IMPORTANT: refresh token rotates on every use — persist the new one
  // immediately, or the next refresh attempt for this shop will fail.
  await db.integration.update({
    where: { shop_provider: { shop, provider: "KLAVIYO" } },
    data: {
      accessTokenEncrypted: encrypt(tokens.access_token),
      refreshTokenEncrypted: encrypt(tokens.refresh_token),
    },
  });

  return tokens.access_token;
}

async function revokeKlaviyoToken(refreshToken: string): Promise<void> {
  const basicAuth = Buffer.from(
    `${process.env.KLAVIYO_CLIENT_ID}:${process.env.KLAVIYO_CLIENT_SECRET}`,
  ).toString("base64");

  try {
    const response = await fetch(`${KLAVIYO_ENDPOINT}/oauth/revoke`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ token: refreshToken }),
    });

    if (!response.ok) {
      console.error("[klaviyo] Token revoke failed:", await response.text());
    }
  } catch (err) {
    // Never block disconnect on this — worst case, the token just
    // expires naturally within the hour instead of being revoked now.
    console.error("[klaviyo] Token revoke request failed:", err);
  }
}

/**
 * Sends a custom event to Klaviyo for a shop, if that shop has Klaviyo
 * connected and has this specific event type enabled. Never throws —
 * this must never be allowed to break the caller's real business logic
 * (order processing, prize fulfillment), so every failure is caught,
 * logged, and swallowed.
 */
async function sendKlaviyoEvent(
  shop: string,
  event: KlaviyoEventPayload,
): Promise<boolean> {
  try {
    const enabled = await isEventEnabled(shop, event.eventName);
    console.log(
      `[klaviyo] sendKlaviyoEvent: ${event.eventName}, enabled: ${enabled}, shop: ${shop}`,
    );
    if (!enabled) return false;;

    const accessToken = await getValidAccessToken(shop);
    if (!accessToken) return false; // not connected, or refresh failed

    const payload = {
      data: {
        type: "event",
        attributes: {
          properties: event.properties,
          time: new Date().toISOString(),
          unique_id: event.uniqueId,
          metric: {
            data: {
              type: "metric",
              attributes: { name: event.eventName },
            },
          },
          profile: {
            data: {
              type: "profile",
              attributes: {
                email: event.email,
                properties: event.profileProperties ?? {},
              },
            },
          },
        },
      },
    };

    const success = await postEventWithRetry(accessToken, payload);
    console.log(`[klaviyo] event send result for ${event.eventName}:`, success);
    return success;
  } catch (err) {
    console.error(
      `[klaviyo] sendKlaviyoEvent failed for ${shop}, event ${event.eventName}:`,
      err,
    );
    return false;
  }
}

async function postEventWithRetry(
  accessToken: string,
  payload: object,
  maxRetries = 3,
): Promise<boolean> {
  let backoffMs = 1000;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const response = await fetch(`${KLAVIYO_ENDPOINT}/api/events/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        revision: "2026-07-15",
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 202) return true;

    if (response.status === 429) {
      const retryAfter =
        Number(response.headers.get("Retry-After")) || backoffMs / 1000;
      await new Promise((r) => setTimeout(r, retryAfter * 1000));
      continue;
    }

    if (response.status >= 500) {
      await new Promise((r) => setTimeout(r, Math.min(backoffMs, 60000)));
      backoffMs *= 2;
      continue;
    }

    // 4xx (not 429) — don't retry, this won't resolve itself.
    console.error(
      "[klaviyo] Event send failed (no retry):",
      response.status,
      await response.text(),
    );
    return false;
  }

  console.error("[klaviyo] Event send exhausted retries");
  return false;
}

async function isEventEnabled(
  shop: string,
  eventName: KlaviyoEventPayload["eventName"],
): Promise<boolean> {
  const featureEnabled = await isFeatureEnabled("klaviyo", shop);
  if (!featureEnabled) return false;

  const integration = await db.integration.findUnique({
    where: { shop_provider: { shop, provider: "KLAVIYO" } },
  });
  if (!integration) return false;

  const metadata =
    (integration.metadata as { eventPreferences?: Record<string, boolean> }) ??
    {};
  const prefKey = EVENT_TO_PREFERENCE_KEY[eventName];
  // Default to enabled if the preference was never explicitly set,
  // matching the loader's own default-to-true behavior.
  return metadata.eventPreferences?.[prefKey] ?? true;
}

async function getKlaviyoMetricIds(
  accessToken: string,
  integrationName: string,
): Promise<Record<string, string>> {
  const url = new URL("https://a.klaviyo.com/api/metrics/");
  url.searchParams.set(
    "filter",
    `equals(integration.name,"${integrationName}")`,
  );
  url.searchParams.set(
    "fields[metric]",
    "name,integration.id,integration.name",
  );

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      revision: "2026-07-15",
    },
  });

  if (!response.ok) {
    console.error("[klaviyo] Get Metrics failed:", await response.text());
    return {};
  }

  const body = await response.json();
  const metricsByName: Record<string, string> = {};
  for (const metric of body.data ?? []) {
    const name = metric.attributes?.name;
    if (name) metricsByName[name] = metric.id;
  }
  return metricsByName;
}

async function getFlowTriggersForMetric(
  accessToken: string,
  metricId: string,
): Promise<KlaviyoFlowTrigger[]> {
  const response = await fetch(
    `${KLAVIYO_ENDPOINT}/api/metrics/${metricId}/flow-triggers`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        revision: "2026-07-15",
      },
    },
  );

  if (!response.ok) {
    console.error(
      `[klaviyo] Get Flow Triggers failed for metric ${metricId}:`,
      await response.text(),
    );
    return [];
  }

  const body = await response.json();
  return (body.data ?? []).map(
    (flow: {
      id: string;
      attributes?: {
        name: string;
        status: string;
        archived: boolean;
      };
    }) => ({
      id: flow.id,
      name: flow.attributes?.name,
      status: flow.attributes?.status,
      archived: flow.attributes?.archived ?? false,
    }),
  );
}

async function getFlowInstallStatus(shop: string): Promise<{
  creditsEarned: KlaviyoFlowTrigger[];
  prizeWon: KlaviyoFlowTrigger[];
} | null> {
  const accessToken = await getValidAccessToken(shop);
  if (!accessToken) return null;

  const integrationName = "Post-Purchase Gamification";
  const metricIds = await getKlaviyoMetricIds(accessToken, integrationName);
  console.log("[klaviyo] resolved metric ids:", metricIds);

  const creditsEarnedId = metricIds["Credits Earned"];
  const prizeWonId = metricIds["Prize Won"];

  const [creditsEarned, prizeWon] = await Promise.all([
    creditsEarnedId
      ? getFlowTriggersForMetric(accessToken, creditsEarnedId)
      : [],
    prizeWonId ? getFlowTriggersForMetric(accessToken, prizeWonId) : [],
  ]);

  return { creditsEarned, prizeWon };
}

export {
  fetchKlaviyoAccountInfo,
  getValidAccessToken,
  revokeKlaviyoToken,
  postEventWithRetry,
  sendKlaviyoEvent,
  seedKlaviyoMetrics,
  getKlaviyoMetricIds,
  getFlowInstallStatus,
};
