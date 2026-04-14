import { updateOrderStatus, updateUsageRecord } from "app/api";
import { OrderStatus, UsageRecordStatus } from "app/constants/enums";
import { authenticate } from "app/shopify.server";
import { getStatusText, prepareFailedResponse, prepareSuccessResponse, resolveAll } from "app/utils";
import { error, log } from "app/utils/logger";
import { ActionFunctionArgs } from "react-router";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/refunds.create.tsx";
  try {
    const { admin, payload, shop } = await authenticate.webhook(request);
    if (!admin) {
      return prepareFailedResponse("Unauthorized Access", "Failed to Process Refund Creation Webhook", 401)
    }
    const order = {
      id: payload.transactions[0].order_id,
      refund: payload.refund_line_items
    };
    log(ctx, "Received Refund Creation Webhook", {
      shop,
      order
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

    const [refundResponse, recordResponse] = await resolveAll([
      updateOrderStatus(admin, shop, order.id, OrderStatus.Refunded, totalRefunded),
      updateUsageRecord(admin, {
        shop, 
        orderID: order.id,
        status: UsageRecordStatus.Pending
      })
    ]);
    if (refundResponse.error) {
      throw new Error(refundResponse.error);
    }
    if (recordResponse.error) {
      throw new Error(recordResponse.error);
    }
    log(ctx, "Successfully Refunded Order and Reset Credits", {
      shop,
      order: { ...order, remainingCredit: refundResponse.data.remainingCredit },
      usageRecord: recordResponse.data,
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
