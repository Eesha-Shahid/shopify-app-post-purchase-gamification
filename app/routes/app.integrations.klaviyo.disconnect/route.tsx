import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "app/shopify.server";
import db from "app/db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  console.log("[klaviyo disconnect] action hit");
  try {
    const { session } = await authenticate.admin(request);
    console.log("[klaviyo disconnect] authenticated, shop:", session.shop);

    await db.integration.deleteMany({
      where: { shop: session.shop, provider: "KLAVIYO" },
    });

    console.log("[klaviyo disconnect] deleted");
    return { success: true };
  } catch (err) {
    console.error("[klaviyo disconnect] threw:", err);
    throw err;
  }
};