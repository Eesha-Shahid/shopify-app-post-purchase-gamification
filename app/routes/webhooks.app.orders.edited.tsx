import { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { orderEditQueue } from "redis/queue";

export async function action({ request }: ActionFunctionArgs) {
  const { shop, topic, payload } = await authenticate.webhook(request);

  const edit = payload?.order_edit;
  if (!edit) {
    console.error("[webhooks/order_edits.create.tsx] Missing order_edit in payload:", JSON.stringify(payload));
    return new Response(null, { status: 200 });
  }

  const orderID = edit.order_id;
  const editID = edit.id;
  const appID = edit.app_id; // logged only, not used to gate processing
  const additions: Array<{ id: number; delta: number }> = edit.line_items?.additions ?? [];

  console.log("[webhooks/order_edits.create.tsx] Incoming order edit:", {
    shop,
    orderID,
    editID,
    appID,
    additionsCount: additions.length,
  });

  if (additions.length === 0) {
    console.log("[webhooks/order_edits.create.tsx] No line items added, skipping:", { shop, orderID, editID });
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
      addedLineItemIDs: additions.map((a) => String(a.id)),
    },
    { jobId, attempts: 5, backoff: { type: "exponential", delay: 2000 } },
  );

  console.log("[webhooks/order_edits.create.tsx] Order edit queued for processing:", { shop, orderID, editID, jobId });

  return new Response(null, { status: 200 });
}