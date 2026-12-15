// app/routes/webhooks.app.refunds.create.tsx
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { prepareFailedResponse } from "app/utils";
import { error, log } from "app/utils/logger";
import { orderStatusQueue } from "redis/queue";
import { OrderStatus } from "app/constants/enums";
import { methodNotAllowed } from "app/utils/method-not-allowed.server";
import { OrderStatusJobData } from "redis/types";

export const loader = ({ request }: LoaderFunctionArgs) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/refunds.create.tsx";
  try {
    const { payload, shop, session, webhookId } = await authenticate.webhook(request);

    const orderID = payload.transactions?.[0]?.order_id;
    if (!orderID) {
      log(ctx, "Skipped: no order id on refund payload (empty transactions)", { shop, webhookId });
      return new Response(null, { status: 200 });
    }

    await orderStatusQueue.add(
      "update-status",
      {
        context: { shop, accessToken: session?.accessToken },
        orderID: String(orderID),
        status: OrderStatus.Refunded,
        refundID: String(payload.id),
        webhookId,
      } as OrderStatusJobData,
      {
        // NOTE: not deduped by refund ID — a shop can issue multiple partial
        // refunds against the same order, each needing its own recalculation.
        // jobId intentionally includes a per-webhook-delivery marker instead.
        jobId: `order-status-${shop}-${orderID}-refund-${payload.id ?? Date.now()}`,
        attempts: 5,
        backoff: { type: "exponential", delay: 5000 },
      },
    );

    log(ctx, "Refund queued for processing", { shop, orderID, orderNumber: payload.order_number, webhookId });
    return new Response(null, { status: 200 });
  } catch (err) {
    error(ctx, "Failed to enqueue refund", { err: String(err), webhookId: request.headers.get("X-Shopify-Webhook-Id") });
    return prepareFailedResponse(err, "Failed to Queue Refund");
  }
};