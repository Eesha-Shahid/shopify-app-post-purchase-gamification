import {
  getOrderAndPrizeByToken,
  claimGamePrize
} from "app/api";
import {
  authenticateExternal,
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
} from "app/utils";
import { HttpError } from "app/utils/error";
import type { LoaderFunctionArgs } from "react-router";
import { unauthenticated } from "../shopify.server";
import { error, log } from "app/utils/logger";
import { cors } from "remix-utils/cors";

export function withCors(request: Request, response: Response) {
  return cors(request, response, {
    methods: ["GET", "POST", "OPTIONS"],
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
  return withCors(
    request,
    new Response(null, {
      status: 204,
    }),
  );
};

export const action = async ({ request }: LoaderFunctionArgs) => {
  const ctx = "api/game/claim";
  log(ctx, "Incoming External Game Request", {
    allowedOrigin: process.env.VITE_APP_URL,
    origin: request.headers.get("origin"),
  });

  // Getting context from requests that dont come from Shopify
  const authenticateResponse = await authenticateExternal(request);
  const authenticate = await authenticateResponse.json();

  if (authenticate.error)
    throw new HttpError(authenticate.error, authenticateResponse.status);

  const { shop, token } = authenticate.data;
  const { session } = await unauthenticated.admin(shop);
  const accessToken = session.accessToken;

  try {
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

    // Add prize to db and shopify
    const { gameType, sessionId } = await request.json();
    const addResponse = await claimGamePrize(
      { shop, accessToken },
      orderAndPrize,
      Number(gameType),
      sessionId
    );
    const addResult = await addResponse.json();
    if (addResult.error)
      throw new HttpError(addResult.error, addResponse.status);

    return await withCors(
      request,
      prepareSuccessResponse(addResult.data, "Prize Claimed Successfully"),
    );
  } catch (err) {
    const message = "Failed to Claim Prize";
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
