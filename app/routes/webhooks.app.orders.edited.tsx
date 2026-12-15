import { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { orderEditQueue } from "redis/queue";
import { error, log } from "app/utils/logger";

export async function action({ request }: ActionFunctionArgs) {
  const { shop, payload, webhookId } = await authenticate.webhook(request);
  const ctx = "webhooks/orders.edited.tsx";

  const edit = payload?.order_edit;
  if (!edit) {
    error(ctx, "Missing order_edit in payload", { shop, webhookId, payload });
    return new Response(null, { status: 200 });
  }

  const orderID = edit.order_id;
  const editID = edit.id;
  const appID = edit.app_id;
  const additions: Array<{ id: number; delta: number }> =
    edit.line_items?.additions ?? [];
  const removals: Array<{ id: number; delta: number }> =
    edit.line_items?.removals ?? [];

  log(ctx, "Incoming order edit", {
    shop,
    orderID,
    editID,
    appID,
    additionsCount: additions.length,
    removalsCount: removals.length,
    webhookId,
  });

  if (additions.length === 0 && removals.length === 0) {
    log(ctx, "No line item changes, skipping:", { shop, orderID, editID, webhookId });
    return new Response(null, { status: 200 });
  }

  const jobId = `order-edit-${shop}-${orderID}-${editID}`;

  await orderEditQueue.add(
    "process-order-edit",
    {
      shop,
      orderID: String(orderID),
      editID: String(editID),
      appID: appID != null ? String(appID) : undefined,
      addedLineItems: additions.map((a) => ({ id: String(a.id), delta: a.delta })),
      removedLineItems: removals.map((r) => ({ id: String(r.id), delta: r.delta })),
      webhookId,
    },
    { jobId, attempts: 5, backoff: { type: "exponential", delay: 2000 } },
  );

  log(ctx, "Order edit queued for processing:", {
    shop,
    orderID,
    editID,
    jobId,
    webhookId,
  });

  return new Response(null, { status: 200 });
}
