import { LoaderFunctionArgs } from "react-router";
import {
  describeError,
  UNREACHABLE_ERROR_PREFIX,
} from "app/api/analytics-sync.server";
import {
  getStoreConversion,
  isReportDate,
  isTimeZone,
  type ConversionGranularity,
} from "app/api/conversion.server";
import { authenticateCron } from "app/routes/api.cron.sync-analytics";
import { unauthenticated } from "app/shopify.server";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { error, log } from "app/utils/logger";

const ctx = "api/shop-conversion";

// One shop's conversion rate, read live from Shopify for the internal admin's
// shop page. `from` and `to` are local times in `timezone`.
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const [authenticated] = await resolveAll([authenticateCron(request)]);
  if (authenticated.error) {
    return prepareFailedResponse(authenticated.error, "Unauthorized", 401);
  }

  const params = new URL(request.url).searchParams;
  const shop = params.get("shop");
  const since = params.get("from");
  const until = params.get("to");
  const granularity = params.get("granularity");
  const timezone = params.get("timezone") ?? "UTC";
  if (
    !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop ?? "") ||
    !isReportDate(since) ||
    !isReportDate(until) ||
    since > until ||
    !isTimeZone(timezone) ||
    !["hour", "day", "month"].includes(granularity ?? "")
  ) {
    return prepareFailedResponse("Invalid shop, dates, granularity or time zone", null, 400);
  }

  try {
    const { admin } = await unauthenticated.admin(shop!);
    return prepareSuccessResponse(
      await getStoreConversion(admin, {
        since,
        until,
        granularity: granularity as ConversionGranularity,
        timezone,
      }),
    );
  } catch (err) {
    const message = await describeError(err);
    if (message.startsWith(UNREACHABLE_ERROR_PREFIX)) {
      log(ctx, message, { shop });
      return prepareSuccessResponse({ status: "unreachable" });
    }
    error(ctx, "Failed to read the conversion rate", message);
    return prepareFailedResponse(message, "Failed to read the conversion rate");
  }
};
