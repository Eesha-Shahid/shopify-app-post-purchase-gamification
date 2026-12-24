import { LoaderFunctionArgs } from "react-router";
import {
  describeError,
  UNREACHABLE_ERROR_PREFIX,
} from "app/api/analytics-sync.server";
import { getShopAov, type AovGranularity } from "app/api/shop-aov.server";
import { authenticateCron } from "app/routes/api.cron.sync-analytics";
import { unauthenticated } from "app/shopify.server";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { error, log } from "app/utils/logger";

const ctx = "api/shop-aov";

// A UTC time such as "2026-12-01T00:00:00.000Z".
const parseTime = (value: string | null) =>
  value && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) && !isNaN(Date.parse(value))
    ? new Date(value)
    : null;

const isTimeZone = (value: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

// One shop's average order value, read live from its orders for the internal
// admin's shop page. `to` isn't included.
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const [authenticated] = await resolveAll([authenticateCron(request)]);
  if (authenticated.error) {
    return prepareFailedResponse(authenticated.error, "Unauthorized", 401);
  }

  const params = new URL(request.url).searchParams;
  const shop = params.get("shop") ?? "";
  const from = parseTime(params.get("from"));
  const to = parseTime(params.get("to"));
  const granularity = params.get("granularity") ?? "";
  const timezone = params.get("timezone") ?? "UTC";
  if (
    !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) ||
    !from ||
    !to ||
    from >= to ||
    !isTimeZone(timezone) ||
    !["hour", "day", "month"].includes(granularity)
  ) {
    return prepareFailedResponse("Invalid shop, dates, granularity or time zone", null, 400);
  }

  try {
    const { admin } = await unauthenticated.admin(shop);
    return prepareSuccessResponse(
      await getShopAov(admin, {
        from,
        to,
        granularity: granularity as AovGranularity,
        timezone,
      }),
    );
  } catch (err) {
    const message = await describeError(err);
    if (message.startsWith(UNREACHABLE_ERROR_PREFIX)) {
      log(ctx, message, { shop });
      return prepareSuccessResponse({ status: "unreachable" });
    }
    error(ctx, "Failed to read the average order value", message);
    return prepareFailedResponse(message, "Failed to read the average order value");
  }
};
