import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { log, error } from "app/utils/logger";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/customers.data_request";

  try {
    const { payload, shop } = await authenticate.webhook(request);

    log(ctx, "Received customers/data_request webhook", {
      shop,
      payload,
    });

    // TODO: Look up and return / log what data you hold for this customer.
    // For automated checks, a 200 is enough as long as HMAC is verified.

    return new Response(null, { status: 200 });
  } catch (err) {
    error(ctx, "Failed to handle customers/data_request webhook", {
      err: String(err),
    });
    // Non-2xx tells Shopify to retry; keep failures rare.
    return new Response("Failed to handle webhook", { status: 500 });
  }
};