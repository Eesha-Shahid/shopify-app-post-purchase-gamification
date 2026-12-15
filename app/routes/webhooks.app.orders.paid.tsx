import { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { orderPaidQueue } from "redis/queue";
import { log } from "app/utils/logger";

export async function action({ request }: ActionFunctionArgs) {
  const { shop, payload, webhookId } = await authenticate.webhook(request);
  const ctx = "webhooks/orders.paid.tsx";

  const orderID = payload.admin_graphql_api_id?.split("/").pop();
  if (!orderID) {
    log(ctx, "Skipped: order has no id", { shop, webhookId });
    return new Response(null, { status: 200 });
  }

  // updated_at is ISO 8601 with a timezone offset (e.g. ...T14:40:55-05:00),
  // which contains 3 colons — BullMQ's job-ID validation only accepts a
  // colon-containing ID that splits into exactly 3 parts, and this splits
  // into 4, so orderPaidQueue.add() would throw before enqueueing anything
  // at all. Convert to epoch milliseconds instead — colon-free, and still
  // changes per genuinely distinct payment event.
  const updatedAtMs = payload.updated_at ? Date.parse(payload.updated_at) : NaN;
  const jobId = `order-paid-${shop}-${orderID}-${Number.isNaN(updatedAtMs) ? Date.now() : updatedAtMs}`;
  await orderPaidQueue.add(
    "process-order-paid",
    { shop, orderID: String(orderID), webhookId },
    { jobId, attempts: 5, backoff: { type: "exponential", delay: 2000 } },
  );

  log(ctx, "Order-paid event queued for processing", { shop, orderID, jobId, webhookId });
  return new Response(null, { status: 200 });
}