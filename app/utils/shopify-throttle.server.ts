import { AdminApiContext } from "@shopify/shopify-app-react-router/server";

// At least 30s of waiting, enough to outlast another bulk read on the same shop.
const MAX_ATTEMPTS = 30;
const MIN_RETRY_WAIT_MS = 1000;

type QueryCost = {
  requestedQueryCost: number;
  throttleStatus: { currentlyAvailable: number; restoreRate: number };
};

export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// How long until the shop's rate-limit bucket can afford this query again.
const msUntilAffordable = (cost?: QueryCost) => {
  if (!cost) return 0;
  const { currentlyAvailable, restoreRate } = cost.throttleStatus;
  const deficit = cost.requestedQueryCost - currentlyAvailable;
  return deficit > 0 ? Math.ceil((deficit / restoreRate) * 1000) : 0;
};

const isThrottled = (error: any) =>
  error?.body?.errors?.graphQLErrors?.some(
    (e: any) => e?.extensions?.code === "THROTTLED",
  ) ?? false;

// Runs an Admin GraphQL query that is part of a bulk read, waiting out
// THROTTLED responses. `cooldownMs` is how long to wait before sending the same
// query again so that it isn't refused. Run such queries one at a time:
// parallel ones can starve each other until their retries run out.
export async function graphqlWithThrottleRetry<T>(
  admin: AdminApiContext,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ data: T; cooldownMs: number }> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await admin.graphql(query, { variables });
      const body = (await response.json()) as {
        data?: T;
        extensions?: { cost?: QueryCost };
      };
      if (!body.data) throw new Error("No data returned from Shopify");

      return {
        data: body.data,
        cooldownMs: msUntilAffordable(body.extensions?.cost),
      };
    } catch (error: any) {
      if (!isThrottled(error) || attempt >= MAX_ATTEMPTS) throw error;
      await sleep(
        Math.max(
          msUntilAffordable(error.body.extensions?.cost),
          MIN_RETRY_WAIT_MS,
        ),
      );
    }
  }
}
