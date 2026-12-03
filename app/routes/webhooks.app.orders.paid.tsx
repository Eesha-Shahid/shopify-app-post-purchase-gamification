import { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { orderPaidQueue } from "redis/queue";
import { log } from "app/utils/logger";

export async function action({ request }: ActionFunctionArgs) {
  const { shop, payload } = await authenticate.webhook(request);
  const ctx = "webhooks/orders.paid.tsx";

  const orderID = payload.admin_graphql_api_id?.split("/").pop();
  if (!orderID) {
    log(ctx, "Skipped: order has no id", { shop });
    return new Response(null, { status: 200 });
  }

  // NOTE: not deduped by order ID alone — a merchant can add an upsell via
  // an order edit after this order's first orders/paid event already
  // settled, and that second payment needs its own settlement run. Scope
  // the jobId to this specific payload (via its updated_at) so a genuinely
  // new payment event isn't silently absorbed by the first one's completed
  // job, while Shopify retrying the same delivery (identical updated_at)
  // still dedupes correctly.
  const jobId = `order-paid-${shop}-${orderID}-${payload.updated_at ?? Date.now()}`;
  await orderPaidQueue.add(
    "process-order-paid",
    { shop, orderID: String(orderID) },
    { jobId, attempts: 5, backoff: { type: "exponential", delay: 2000 } },
  );

  log(ctx, "Order-paid event queued for processing", { shop, orderID, jobId });
  return new Response(null, { status: 200 });
}