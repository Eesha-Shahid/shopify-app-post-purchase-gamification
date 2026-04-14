import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import {
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { error, log } from "app/utils/logger";
import { updateOrderStatus, updateUsageRecord } from "app/api";
import { OrderStatus, UsageRecordStatus } from "app/constants/enums";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/orders.cancelled.tsx";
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
      id: payload.admin_graphql_api_id.split("/").pop(),
      orderNumber: payload.order_number,
    };
    log(ctx, "Received Order Cancelled Webhook", {
      shop,
      order,
    });
    const [cancelResponse, recordResponse] = await resolveAll([
      updateOrderStatus(admin, shop, order.id, OrderStatus.Cancelled),
      updateUsageRecord(admin, {
        shop,
        orderID: order.id,
        status: UsageRecordStatus.Cancelled,
      }),
    ]);
    if (cancelResponse.error) {
      throw new Error(cancelResponse.error);
    }
    if (recordResponse.error) {
      throw new Error(recordResponse.error);
    }
    log(ctx, "Successfully Cancelled Order and Reset Credits", {
      shop,
      order: {
        ...order,
        remainingCredit: cancelResponse.data.remainingCredit,
      },
      usageRecord: recordResponse.data,
    });
    return prepareSuccessResponse(
      {
        order: order.orderNumber,
        remainingCredit: cancelResponse.data.remainingCredit,
      },
      "Successfully Processed Order Cancelled Webhook",
    );
  } catch (err) {
    error(
      ctx,
      "Failed To Process Order Cancelled Webhook",
      `${err} ${500} ${getStatusText(500)}`,
    );
    return prepareFailedResponse(
      err,
      "Failed to Process Order Cancelled Webhook",
    );
  }
};
