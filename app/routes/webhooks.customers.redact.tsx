import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { log, error } from "app/utils/logger";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/customers.redact";

  try {
    const { payload, shop } = await authenticate.webhook(request);

    log(ctx, "Received customers/redact webhook", {
      shop,
      payload,
    });

    // TODO: Delete/anonymize customer data in your storage.

    return new Response(null, { status: 200 });
  } catch (err) {
    error(ctx, "Failed to handle customers/redact webhook", {
      err: String(err),
    });
    return new Response("Failed to handle webhook", { status: 500 });
  }
};