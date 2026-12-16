import {
  getOrderAndPrizeByToken,
  getWidgetSettings,
  getGameSession,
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
import { error, log } from "app/utils/logger";
import { getShopCurrency } from "app/utils/shop-currency.server";
import { cors } from "remix-utils/cors";
import { ICouponPrize, IPrize } from "app/definitions/types";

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
  const ctx = "api/game/start";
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

  try {
    // Fetch Order Details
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

    // Fetch Widget Details
    const currencyPromise = getShopCurrency(shop);
    const [widgetResponse] = await resolveAll([getWidgetSettings(shop)]);
    if (widgetResponse.error) throw new Error(widgetResponse.error);

    // Fetch Session Details
    const url = new URL(request.url);
    const sessionId = url.searchParams.get("sessionId");
    const sessionResponse = await getGameSession(
      sessionId === "null" ? null : sessionId,
    );
    const sessionResult = await sessionResponse.json();
    if (
      !sessionResponse.ok &&
      sessionResponse.status !== 400 &&
      sessionResponse.status !== 404
    ) {
      throw new HttpError(sessionResult.error);
    }

    return await withCors(
      request,
      prepareSuccessResponse(
        {
          gameDetails: {
            selectedGame: orderAndPrize.selectedGame,
            prizes: orderAndPrize.prizes.map((prize: IPrize) => ({
              name: prize.name,
              message: prize.message,
              discountCode: (prize as ICouponPrize).discountCode,
              type: prize.type,
              imageFile: prize.imageFile,
            })),
            remainingCredit: orderAndPrize.remainingCredit,
            expired: orderAndPrize.expired,
            gameVisuals: orderAndPrize.gameVisuals,
          },
          widgetSettings: {
            ...widgetResponse.data,
            creditPerAmount: orderAndPrize.creditPerAmount,
            currency: await currencyPromise,
            scopedResources: orderAndPrize.scopedResources ?? null,
            scopeType: orderAndPrize.scopeType,
            iconDisplay:
              !orderAndPrize.expired &&
              widgetResponse.data.iconDisplay === "enabled",
          }, 
          session: sessionResult.data,
        },
        "Game Details Fetched Successfully.",
      ),
    );
  } catch (err) {
    const message = "Failed to Fetch Game Details";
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
