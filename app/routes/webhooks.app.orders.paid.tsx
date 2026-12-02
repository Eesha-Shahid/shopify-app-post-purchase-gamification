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

  const jobId = `order-paid-${shop}-${orderID}`;
  await orderPaidQueue.add(
    "process-order-paid",
    { shop, orderID: String(orderID) },
    { jobId, attempts: 5, backoff: { type: "exponential", delay: 2000 } },
  );

  log(ctx, "Order-paid event queued for processing", { shop, orderID, jobId });
  return new Response(null, { status: 200 });
}