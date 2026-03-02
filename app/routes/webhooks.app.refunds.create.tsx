import { updateOrderStatus } from "app/api";
import { OrderStatus } from "app/constants/enums";
import { authenticate } from "app/shopify.server";
import { getStatusText, prepareFailedResponse, prepareSuccessResponse, resolveAll } from "app/utils";
import { error, log } from "app/utils/logger";
import { ActionFunctionArgs } from "react-router";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/refunds.create.tsx";
  try {
    const { payload, shop } = await authenticate.webhook(request);
    const order = {
      id: payload.transactions[0].order_id,
      refund: payload.refund_line_items
    };
    log(ctx, "Received Refund Creation Webhook", {
      shop,
      order
    });
    const [refundResponse] = await resolveAll([
      updateOrderStatus(shop, order.id, OrderStatus.Refunded),
    ]);
    if (refundResponse.error) {
      throw new Error(refundResponse.error);
    }
    log(ctx, "Successfully Refunded Order and Reset Credits", {
      shop,
      order: { ...order, remainingCredit: refundResponse.data.remainingCredit },
    });
    return prepareSuccessResponse(
      {
        order: order.id,
        refund: order.refund,
        remainingCredit: refundResponse.data.remainingCredit,
      },
      "Successfully Processed Order Cancelled Webhook",
    );
  } catch (err) {
    error(
      ctx,
      "Failed To Process Refund Creation Webhook",
      `${err} ${500} ${getStatusText(500)}`,
    );
    return prepareFailedResponse(
      err,
      "Failed to Process Refund Creation Webhook",
    );
  }
};
