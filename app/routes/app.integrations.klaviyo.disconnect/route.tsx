import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "app/shopify.server";
import db from "app/db.server";
import { decrypt } from "app/utils/klaviyo-integration.server";
import { revokeKlaviyoToken } from "app/api";

export const action = async ({ request }: ActionFunctionArgs) => {
  console.log("[klaviyo disconnect] action hit");
  try {
    const { session } = await authenticate.admin(request);
    console.log("[klaviyo disconnect] authenticated, shop:", session.shop);

    const integration = await db.integration.findUnique({
    where: { shop_provider: { shop: session.shop, provider: "KLAVIYO" } },
    });

    if (integration?.refreshTokenEncrypted) {
      const refreshToken = decrypt(integration.refreshTokenEncrypted);
      await revokeKlaviyoToken(refreshToken);
      console.log("[klaviyo disconnect] token revoked");
    }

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