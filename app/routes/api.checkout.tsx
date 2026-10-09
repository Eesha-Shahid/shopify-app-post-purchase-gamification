import {
  buildGameLink,
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  withCors,
} from "app/utils";
import { getActiveGamificationCampaign, getOrderAndPrizeByID } from "app/api";
import { authenticate } from "../shopify.server";
import { HttpError } from "app/utils/error";
import { error, log } from "app/utils/logger";
import { getFileUrl } from "app/utils/file";

export const loader = async ({ request }: { request: Request }) => {
  const ctx = "api/checkout.tsx";
  log(ctx, "Incoming Checkout Request", {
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

    // Authenticate checkout extension
    const { sessionToken } = await authenticate.public.checkout(request);
    if (!sessionToken)
      throw new HttpError("Failed To Authenticate Checkout Request", 401);

    const url = new URL(request.url);
    const orderID = url.searchParams.get("orderID");
    const shop = sessionToken.dest;

    if (!orderID)
      throw new HttpError("Missing Parameters In Checkout Request", 400);

    // Fetch active campaign
    const [campaign] = await resolveAll([getActiveGamificationCampaign(shop)]);
    if (campaign.error) throw new Error(campaign.error);
    if (!campaign.data) {
      log(ctx, "No Active Campaign Currently", orderID);
      return await withCors(
        request,
        prepareSuccessResponse(null, "No Active Campaign Currently"),
      );
    }

    // Fetch order and prize
    const [orderAndPrize] = await resolveAll([
      getOrderAndPrizeByID(shop, Number(orderID)),
    ]);
    if (orderAndPrize.error) throw new Error(orderAndPrize.error);
    const { remainingCredit, gameToken, hmac, gameType } = orderAndPrize.data;

    const result =
      orderAndPrize.data === null
        ? null
        : {
            remainingCredit,
            gameType,
            link: buildGameLink(shop, gameToken, hmac),
            previewImageUrl: orderAndPrize.data.campaign?.generatedPreviewImage
              ? getFileUrl(orderAndPrize.data.campaign.generatedPreviewImage)
              : null,
          };
    log(ctx, "Checkout Request Completed Successfully", result);

    return await withCors(
      request,
      prepareSuccessResponse(result, "Checkout Request Completed Successfully"),
    );
  } catch (err) {
    const errMsg = "Failed to Complete Checkout Request";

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
        prepareFailedResponse(
          bodyText || getStatusText(err.status),
          errMsg,
          err.status,
        ),
      );
    }

    error(ctx, errMsg, `${err} ${500} ${getStatusText(500)}`);
    return await withCors(request, prepareFailedResponse(err, errMsg));
  }
};
