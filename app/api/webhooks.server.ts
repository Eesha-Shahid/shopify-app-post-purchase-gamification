import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { createWebhookSubscription } from "app/api";
import { WebhookSubscriptionTopic } from "app/constants/enums";
import { error } from "app/utils/logger";

const initializeWebhooks = async (admin: AdminApiContext) => {
  const ctx = "webhooks.server.ts";
  try {
    const [
      createResponse,
      editResponse,
      cancelResponse,
      refundResponse,
      paidResponse,
    ] = await resolveAll([
      createWebhookSubscription(
        admin,
        WebhookSubscriptionTopic.ORDERS_CREATE,
        "orders/create",
      ),
      createWebhookSubscription(
        admin,
        WebhookSubscriptionTopic.ORDERS_EDITED,
        "orders/edited",
      ),
      createWebhookSubscription(
        admin,
        WebhookSubscriptionTopic.ORDERS_CANCELLED,
        "orders/cancelled",
      ),
      createWebhookSubscription(
        admin,
        WebhookSubscriptionTopic.REFUNDS_CREATE,
        "refunds/create",
      ),
      createWebhookSubscription(
        admin,
        WebhookSubscriptionTopic.ORDERS_PAID,
        "orders/paid",
      ),
    ]);

    if (createResponse.error) {
      throw new Error(createResponse.error);
    }
    if (editResponse.error) {
      throw new Error(editResponse.error);
    }
    if (cancelResponse.error) {
      throw new Error(cancelResponse.error);
    }
    if (refundResponse.error) {
      throw new Error(refundResponse.error);
    }
    if (paidResponse.error) {
      throw new Error(paidResponse.error);
    }
    return prepareSuccessResponse(
      { createResponse, cancelResponse, refundResponse },
      "Webhooks initialized successfully",
    );
  } catch (err) {
    error(ctx, "Failed to initialize webhooks", err);
    return prepareFailedResponse(err, "Failed to initialize webhooks");
  }
};

export { initializeWebhooks };
