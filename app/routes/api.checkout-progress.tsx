import {
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  withCors,
} from "app/utils";
import { getActiveGamificationCampaign } from "app/api";
import { authenticate } from "../shopify.server";
import { HttpError } from "app/utils/error";
import { error, log } from "app/utils/logger";
import { getShopAreaMessages } from "app/utils/i18n.server";

export const loader = async ({ request }: { request: Request }) => {
  const ctx = "api/checkout-progress.tsx";
  log(ctx, "Incoming Checkout Progress Request", {
    allowedOrigin: "https://extensions.shopifycdn.com",
    origin: request.headers.get("origin"),
  });

  try {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 200,
        headers: {
          "Access-Control-Allow-Origin": "https://extensions.shopifycdn.com",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers":
            "Content-Type, Accept, Authorization, X-Requested-With",
        },
      });
    }

    // Same authentication path GamificationButton uses on the checkout
    // side — this runs before an order exists, so there's no orderID here.
    const { sessionToken } = await authenticate.public.checkout(request);
    if (!sessionToken)
      throw new HttpError("Failed To Authenticate Checkout Request", 401);

    const shop = sessionToken.dest;

    const [campaign] = await resolveAll([getActiveGamificationCampaign(shop)]);
    if (campaign.error) throw new Error(campaign.error);

    if (!campaign.data) {
      log(ctx, "No Active Campaign Currently", shop);
      return await withCors(
        request,
        prepareSuccessResponse(null, "No Active Campaign Currently"),
      );
    }

    return await withCors(
      request,
      prepareSuccessResponse(
        {
          creditPerAmount: campaign.data.creditPerAmount,
          i18n: await getShopAreaMessages(shop, "checkout"),
        },
        "Checkout Progress Fetched Successfully",
      ),
    );
  } catch (err) {
    const errMsg = "Failed to Fetch Checkout Progress";

    if (err instanceof HttpError) {
      error(
        ctx,
        errMsg,
        `${err.message} ${err.status} ${getStatusText(err.status)}`,
      );
      return await withCors(
        request,
        prepareFailedResponse(err.message, null, err.status),
      );
    }

    if (err instanceof Response) {
      const bodyText = await err.text().catch(() => "");
      error(
        ctx,
        errMsg,
        `Auth threw Response: ${err.status} ${getStatusText(err.status)} ${bodyText}`,
      );
      return await withCors(
        request,
        prepareFailedResponse(bodyText || getStatusText(err.status), errMsg, err.status),
      );
    }

    error(ctx, errMsg, `${err}`);
    return await withCors(request, prepareFailedResponse(err, errMsg));
  }
};