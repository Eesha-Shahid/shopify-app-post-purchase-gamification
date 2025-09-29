import {
  buildGameLink,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  withCors,
} from "app/utils";
import { getActiveGamificationCampaign, getOrderAndPrizeByID } from "app/api";
import { authenticate } from "app/api/shopify.server";
import { HttpError } from "app/utils/error";

export const loader = async ({ request }: { request: Request }) => {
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
      return prepareSuccessResponse(null, "No Active Campaign Currently");
    }

    // Fetch order and prize
    const [orderAndPrize] = await resolveAll([
      getOrderAndPrizeByID(shop, Number(orderID)),
    ]);
    if (orderAndPrize.error) throw new Error(orderAndPrize.error);
    const { remainingCredit, gameToken, hmac } = orderAndPrize.data;

    return await withCors(
      request,
      prepareSuccessResponse(
        orderAndPrize.data === null
          ? null
          : {
              remainingCredit: remainingCredit,
              link: buildGameLink(gameToken, hmac),
            },
        "Checkout Request Completed Successfully",
      ),
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return await withCors(
        request,
        prepareFailedResponse(error.message, null, error.status),
      );
    }
    return await withCors(
      request,
      prepareFailedResponse(error, "Failed to Complete Checkout Request"),
    );
  }
};
