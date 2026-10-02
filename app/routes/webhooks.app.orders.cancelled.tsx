// app/routes/webhooks.app.orders.cancelled.tsx
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { prepareFailedResponse } from "app/utils";
import { error, log } from "app/utils/logger";
import { orderStatusQueue } from "redis/queue";
import { OrderStatus } from "app/constants/enums";
import { methodNotAllowed } from "app/utils/method-not-allowed.server";

export const loader = ({ request }: LoaderFunctionArgs) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/orders.cancelled.tsx";
  try {
    const { payload, shop, session } = await authenticate.webhook(request);

    const orderID = payload.admin_graphql_api_id?.split("/").pop();
    if (!orderID) {
      log(ctx, "Skipped: no order id on cancel payload", { shop });
      return new Response(null, { status: 200 });
    }

    await orderStatusQueue.add(
      "update-status",
      {
        context: { shop, accessToken: session?.accessToken },
        orderID,
        status: OrderStatus.Cancelled,
        orderNumber: payload.order_number,
      },
      {
        jobId: `order-status-${shop}-${orderID}-cancel`,
        attempts: 5,
        backoff: { type: "exponential", delay: 5000 },
        removeOnFail: false,
      },
    );

    log(ctx, "Cancellation queued for processing", { shop, orderID, orderNumber: payload.order_number });
    return new Response(null, { status: 200 });
  } catch (err) {
    error(ctx, "Failed to enqueue order cancellation", { err: String(err) });
    return prepareFailedResponse(err, "Failed to Queue Order Cancellation");
  }
};
