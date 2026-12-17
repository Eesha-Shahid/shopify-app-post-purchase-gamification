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
import { getShopAreaMessages } from "app/utils/i18n.server";

export const loader = async ({ request }: { request: Request }) => {
  const baseCtx = "api/checkout.tsx";
  log(baseCtx, "Incoming Checkout Request", {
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
    const shop = sessionToken.dest;
    const ctx = `${baseCtx} [shop=${shop ?? "unknown"}]`;

    console.log(ctx, "Authenticated Checkout Request", {
      sessionTokenPresent: !!sessionToken,
    });
    if (!sessionToken)
      throw new HttpError("Failed To Authenticate Checkout Request", 401);

    const url = new URL(request.url);
    const orderID = url.searchParams.get("orderID");

    if (!orderID)
      throw new HttpError("Missing Parameters In Checkout Request", 400);

    // Fetch active campaign
    const [campaign] = await resolveAll([getActiveGamificationCampaign(shop)]);
    log(ctx, "getActiveGamificationCampaign result", {
      orderID,
      error: campaign.error ?? null,
      hasData: !!campaign.data,
    });
    if (campaign.error) throw new Error(campaign.error);
    if (!campaign.data) {
      log(ctx, "No Active Campaign Currently", orderID);
      return await withCors(
        request,
        prepareSuccessResponse(null, "No Active Campaign Currently"),
      );
    }

    // Fetch order and prize
    const orderAndPrizeResponse = await getOrderAndPrizeByID(shop, Number(orderID));
    const orderAndPrizeResult = await orderAndPrizeResponse.json();
    log(ctx, "getOrderAndPrizeByID result", {
      orderID,
      error: orderAndPrizeResult.error ?? null,
      hasData: !!orderAndPrizeResult.data,
    });

    if (!orderAndPrizeResponse.ok) {
      throw new HttpError(orderAndPrizeResult.error, orderAndPrizeResponse.status);
    }

    const orderAndPrize = orderAndPrizeResult.data;
    if (orderAndPrize?.pendingEditID) {
      return await withCors(
        request,
        prepareFailedResponse("Order edit still processing", null, 425),
      );
    }

    const result =
      orderAndPrize === null
        ? null
        : {
            remainingCredit: orderAndPrize.remainingCredit,
            gameType: orderAndPrize.gameType,
            link: buildGameLink(shop, orderAndPrize.gameToken, orderAndPrize.hmac),
            previewImageUrl: orderAndPrize.campaign?.generatedPreviewImage
              ? getFileUrl(orderAndPrize.campaign.generatedPreviewImage)
              : null,
            // Texts for the thank-you block in the shop's language (Settings > Language)
            i18n: await getShopAreaMessages(shop, "checkout"),
          };
    log(ctx, "Checkout Request Completed Successfully", {
      ...result,
      i18n: result?.i18n?.language,
    });

    return await withCors(
      request,
      prepareSuccessResponse(result, "Checkout Request Completed Successfully"),
    );
  } catch (err) {
    const errMsg = "Failed to Complete Checkout Request";

    if (err instanceof HttpError) {
      error(
        baseCtx,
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
        baseCtx,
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

    error(baseCtx, errMsg, `${err} ${500} ${getStatusText(500)}`);
    return await withCors(request, prepareFailedResponse(err, errMsg));
  }
};