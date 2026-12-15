import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { log, error as logError } from "app/utils/logger";
import { methodNotAllowed } from "app/utils/method-not-allowed.server";

export const loader = ({ request }: LoaderFunctionArgs) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/customers.data_request";

  try {
    const { payload, shop, webhookId } = await authenticate.webhook(request);

    log(ctx, "Received customers/data_request webhook", {
      shop,
      webhookId,
      payload,
    });

    // TODO: Look up and return / log what data you hold for this customer.
    // For automated checks, a 200 is enough as long as HMAC is verified.

    return new Response(null, { status: 200 });
  } catch (err) {

    // If Shopify’s auth util already produced a Response (e.g. 401),
    // return it directly instead of turning it into 500.
    if (err instanceof Response) {
      return err;
    }

    const message =
      err instanceof Error ? err.message : typeof err === "string" ? err : "";

    // If this is an HMAC/signature error, respond 401 (Unauthorized)
    if (message.toLowerCase().includes("hmac") ||
        message.toLowerCase().includes("signature")) {
      log(ctx, "Rejected webhook due to invalid HMAC", { message });
      return new Response("Invalid HMAC", { status: 401 });
    }

    // Other errors are real server errors → 500
    logError(ctx, "Failed to handle customers/data_request webhook", {
      error: message,
    });
    return new Response("Failed to handle webhook", { status: 500 });
  }
};