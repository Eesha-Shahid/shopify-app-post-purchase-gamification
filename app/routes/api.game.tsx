import {
  addPrizeToOrderAndPrize,
  getOrderAndPrizeByToken,
  startGameSession,
  getActiveGamificationCampaign,
  getWidgetSettings,
} from "app/api";
import {
  authenticateExternal,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { HttpError } from "app/utils/error";
import type { LoaderFunctionArgs } from "react-router";
import { unauthenticated } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": process.env.VITE_APP_URL!,
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Accept, Authorization, X-Requested-With, X-Game-Hmac",
      },
    });
  }

  // Getting context from requests that dont come from Shopify
  const [authenticate] = await resolveAll([authenticateExternal(request)]);
  if (authenticate.error) throw new Error(authenticate.error);

  const { shop, token } = authenticate.data;
  const { admin } = await unauthenticated.admin(shop);

  const url = new URL(request.url);
  const mode = url.searchParams.get("mode");
  const prize = url.searchParams.get("prize");

  try {
    if (!mode && !prize)
      throw new HttpError("Missing Parameters In External Game Request");

    // Fetch Details Using Token
    const orderAndPrizeResponse = await getOrderAndPrizeByToken(shop, token);
    const orderAndPrizeResult = await orderAndPrizeResponse.json();
    if (!orderAndPrizeResponse.ok) {
      throw new HttpError(
        orderAndPrizeResult.error,
        orderAndPrizeResponse.status === 400 ||
          orderAndPrizeResponse.status === 404
          ? 401
          : orderAndPrizeResponse.status,
      );
    }
    const orderAndPrize = orderAndPrizeResult.data;

    // CASE 1 = MODE
    if (mode) {
      // Return Details At Start
      if (mode && mode === "start") {
        const [campaign, widgetResponse] = await resolveAll([
          getActiveGamificationCampaign(shop),
          getWidgetSettings(shop),
        ]);
        if (campaign.error) throw new Error(campaign.error);
        if (widgetResponse.error) throw new Error(widgetResponse.error);
        return prepareSuccessResponse(
          {
            gameDetails: orderAndPrize,
            widgetSettings: {
              ...widgetResponse.data,
              iconDisplay:
                campaign.data && widgetResponse.data.iconDisplay === "enabled",
            },
          },
          "Game Details Fetched Successfully.",
        );

        // Update credits and playcount At Play
      } else if (mode && mode === "play") {
        const [result] = await resolveAll([
          startGameSession(shop, orderAndPrize),
        ]);
        if (result.error) throw new Error(result.error);
        return prepareSuccessResponse(
          result.data,
          "Game Session Started Successfully",
        );
      }
      // CASE 2 = PRIZE
    } else if (prize) {
      // Add prize to db and shopify
      const [addResponse] = await resolveAll([
        addPrizeToOrderAndPrize(admin, shop, orderAndPrize.id, Number(prize)),
      ]);
      if (addResponse.error) throw new Error(addResponse.error);

      return prepareSuccessResponse(
        addResponse.data,
        "Prize Added Successfully",
      );
    }
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    const message = `Failed to ${
      mode === "start"
        ? "Fetch Game Details"
        : mode === "play"
          ? "Start Game Session"
          : "Add Prize"
    }`;
    return prepareFailedResponse(error, message);
  }
};
