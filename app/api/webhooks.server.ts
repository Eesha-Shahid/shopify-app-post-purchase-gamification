import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { prepareFailedResponse, prepareSuccessResponse, resolveAll } from "app/utils";
import { createWebhookSubscription, deleteWebhookSubscription } from ".";
import { WebhookSubscriptionTopic } from "app/constants/enums";
import { error } from "app/utils/logger";

const initializeWebhooks = async (admin: AdminApiContext) => {
  const ctx = "webhooks.server.ts";
  try {
    const [createResponse, cancelResponse, refundResponse] = await resolveAll([
      createWebhookSubscription(
        admin,
        WebhookSubscriptionTopic.ORDERS_CREATE,
        "orders/create",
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
    ]);

    if (createResponse.error) {
      throw new Error(createResponse.error);
    }
    if (cancelResponse.error) {
      throw new Error(cancelResponse.error);
    }
    if (refundResponse.error) {
      throw new Error(refundResponse.error);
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
