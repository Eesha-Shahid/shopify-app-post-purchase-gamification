import { randomUUID } from "crypto";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { prepareFailedResponse } from "app/utils";
import { error, log } from "app/utils/logger";
import { orderQueue } from "redis/queue";

import { methodNotAllowed } from "app/utils/method-not-allowed.server";
import { IOrderLineItem } from "app/definitions/types";

export const loader = ({ request }: LoaderFunctionArgs) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/orders.create.tsx";
  // log(ctx, "Starting webhook..")
  try {
    const { payload, shop, session, webhookId } = await authenticate.webhook(request);
    
    const orderID = payload.admin_graphql_api_id?.split("/").pop();
    const customerID = payload.customer?.admin_graphql_api_id?.split("/").pop();

    log(ctx, "Incoming webhook request: ", { shop, orderID, customerID, webhookId });

    if (!orderID) {
      log(ctx, "Skipped: order has no id (draft/POS/API order)", { shop, webhookId });
      return new Response(null, { status: 200 });
    }
    if (!customerID) {
      log(ctx, "Skipped: order has no customer (draft/POS/API order)", { shop, orderID, webhookId });
      return new Response(null, { status: 200 });
    }

    const lineItems: IOrderLineItem[] = (payload.line_items ?? []).map(
      (item: any) => {
        const lineDiscount = (item.discount_allocations ?? []).reduce(
          (sum: number, alloc: { amount?: string }) =>
            sum + Number(alloc.amount ?? 0),
          0,
        );
        return {
          lineItemID: `gid://shopify/LineItem/${item.id}`,
          productID:
            item.product_id != null
              ? `gid://shopify/Product/${item.product_id}`
              : "",
          variantID:
            item.variant_id != null
              ? `gid://shopify/ProductVariant/${item.variant_id}`
              : null,
          // Collection membership isn't in the webhook payload — resolved
          // later in createOrderAndPrize via Admin GraphQL, only if the
          // active campaign actually scopes by collection.
          collectionIDs: [],
          amount: Number(item.price) * item.quantity - lineDiscount,
        };
      },
    );
    log(ctx, "Processed line items..", lineItems);

    const hasGiftCardPayment = (payload.payment_gateway_names ?? []).includes(
      "gift_card",
    );

    await orderQueue.add(
      "process-order",
      {
        context: { shop, accessToken: session?.accessToken },
        orderID,
        orderNumber: payload.order_number,
        customerID,
        spentAmount: payload.subtotal_price,
        lineItems,
        refundedLineItems: [],
        // Orders made outside Shopify's checkout (third-party POS, marketplaces)
        // have no checkout token. Made here, not in the worker, so every
        // retry of the job uses the same one.
        gameToken: payload.checkout_token || randomUUID(),
        hasCheckoutToken: !!payload.checkout_token,
        contactEmail: payload.contact_email,
        billingName: payload.billing_address?.name,
        subtotalPriceSet: payload.subtotal_price_set,
        sourceName: payload.source_name,
        hasGiftCardPayment,
        webhookId,
      },
      {
        jobId: `order-${shop}-${orderID}`, // dedupes while a job with this id is waiting/active
        attempts: 5,
        backoff: { type: "exponential", delay: 5000 },
      },
    );

    log(ctx, "Order queued for processing", { shop, orderID, orderNumber: payload.order_number, webhookId });
    return new Response(null, { status: 200 });
  } catch (err) {
    // Enqueue itself failed (e.g. Redis down) — this is the one case where
    // we still want Shopify's own retry as a fallback, so respond non-2xx.
    error(ctx, "Failed to enqueue order webhook", { err: String(err), webhookId: request.headers.get("X-Shopify-Webhook-Id") });
    return prepareFailedResponse(err, "Failed to Queue Order");
  }
};
