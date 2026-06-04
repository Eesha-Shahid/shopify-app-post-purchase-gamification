import {
  addPrizeToOrderAndPrize,
  getOrderAndPrizeByToken,
  startGameSession,
  getActiveGamificationCampaign,
  getWidgetSettings,
} from "app/api";
import {
  authenticateExternal,
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { HttpError } from "app/utils/error";
import type { LoaderFunctionArgs } from "react-router";
import { unauthenticated } from "../shopify.server";
import { error, log } from "app/utils/logger";
import { cors } from "remix-utils/cors";

export function withCors(request: Request, response: Response) {
  return cors(request, response, {
    methods: ["GET", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Accept",
      "Authorization",
      "X-Requested-With",
      "X-Game-Hmac",
    ],
    origin: process.env.VITE_APP_URL,
  });
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const ctx = "api/game.tsx";
  log(ctx, "Incoming External Game Request", {
    allowedOrigin: process.env.VITE_APP_URL,
    origin: request.headers.get("origin"),
  });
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
  const authenticateResponse = await authenticateExternal(request);
  const authenticate = await authenticateResponse.json();

  if (authenticate.error)
    throw new HttpError(authenticate.error, authenticateResponse.status);

  const { shop, token } = authenticate.data;
  const { admin, session } = await unauthenticated.admin(shop);
  const accessToken = session.accessToken;

  const url = new URL(request.url);
  const mode = url.searchParams.get("mode");
  const prize = url.searchParams.get("prize");

  try {
    if (!mode && !prize)
      throw new HttpError("Missing Parameters In External Game Request", 400);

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
        return await withCors(
          request,
          prepareSuccessResponse(
            {
              gameDetails: orderAndPrize,
              widgetSettings: {
                ...widgetResponse.data,
                creditPerAmount: orderAndPrize.creditPerAmount,
                iconDisplay:
                  !orderAndPrize.expired &&
                  widgetResponse.data.iconDisplay === "enabled",
              },
            },
            "Game Details Fetched Successfully.",
          ),
        );

        // Sends updated campaign details at play
      } else if (mode && mode === "play") {
        const playResponse = await startGameSession(shop, orderAndPrize);
        const playResult = await playResponse.json();
        if (playResult.error)
          throw new HttpError(playResult.error, playResponse.status);
        return await withCors(
          request,
          prepareSuccessResponse(
            playResult.data,
            "Game Session Started Successfully",
          ),
        );
      }
      // CASE 2 = PRIZE
    } else if (prize) {
      // Add prize to db and shopify
      const gameType = url.searchParams.get("gameType");
      const addResponse = await addPrizeToOrderAndPrize(
        admin,
        { shop, accessToken },
        orderAndPrize,
        Number(prize),
        Number(gameType)
      );
      const addResult = await addResponse.json();
      if (addResult.error)
        throw new HttpError(addResult.error, addResponse.status);

      return await withCors(
        request,
        prepareSuccessResponse(addResult.data, "Prize Added Successfully"),
      );
    }
  } catch (err) {
    const message = `Failed to ${
      mode === "start"
        ? "Fetch Game Details"
        : mode === "play"
          ? "Start Game Session"
          : "Add Prize"
    }`;
    if (err instanceof HttpError) {
      error(
        ctx,
        message,
        `${err.message} ${err.status} ${getStatusText(err.status)}`,
      );
      return await withCors(
        request,
        prepareFailedResponse(err.message, null, err.status),
      );
    }
    error(ctx, message, `${err} ${500} ${getStatusText(500)}`);
    return await withCors(request, prepareFailedResponse(err, message));
  }
};
