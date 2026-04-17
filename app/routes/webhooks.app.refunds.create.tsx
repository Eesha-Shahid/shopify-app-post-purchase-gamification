import { updateOrderStatus } from "app/api";
import { OrderStatus } from "app/constants/enums";
import { authenticate } from "app/shopify.server";
import {
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { error, log } from "app/utils/logger";
import { ActionFunctionArgs } from "react-router";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/refunds.create.tsx";
  try {
    const { admin, payload, shop } = await authenticate.webhook(request);
    if (!admin) {
      return prepareFailedResponse(
        "Unauthorized Access",
        "Failed to Process Refund Creation Webhook",
        401,
      );
    }
    const order = {
      id: payload.transactions[0].order_id,
      refund: payload.refund_line_items,
    };
    log(ctx, "Received Refund Creation Webhook", {
      shop,
      order,
    });

    // 1. Total refunded for line items (products)
    const itemsRefundTotal = (payload.refund_line_items || []).reduce(
      (sum: number, refundLineItem: any) => {
        const amountStr =
          refundLineItem?.subtotal_set?.shop_money?.amount ?? "0";
        return sum + parseFloat(amountStr);
      },
      0,
    );

    // 2. Total refunded for shipping (if any shipping is refunded)
    const shippingRefundTotal = (payload.refund_shipping_lines || []).reduce(
      (sum: number, refundShippingLine: any) => {
        const amountStr =
          refundShippingLine?.subtotal_amount_set?.shop_money?.amount ?? "0";
        return sum + parseFloat(amountStr);
      },
      0,
    );

    // 3. Grand total refunded (items + shipping)
    const totalRefunded = itemsRefundTotal + shippingRefundTotal;

    const [refundResponse] = await resolveAll([
      updateOrderStatus(
        admin,
        shop,
        order.id,
        OrderStatus.Refunded,
        totalRefunded,
      ),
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
