import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import {
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { error, log } from "app/utils/logger";
import { updateOrderStatus } from "app/api";
import { OrderStatus } from "app/constants/enums";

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
    const [cancelResponse] = await resolveAll([
      updateOrderStatus(admin, shop, order.id, OrderStatus.Cancelled),
    ]);
    if (cancelResponse.error) {
      throw new Error(cancelResponse.error);
    }
    log(ctx, "Successfully Cancelled Order and Reset Credits", {
      shop,
      order: {
        ...order,
        remainingCredit: cancelResponse.data.remainingCredit,
      },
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
