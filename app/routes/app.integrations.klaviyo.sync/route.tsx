import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "app/shopify.server";
import db from "app/db.server";
import { decrypt, fetchKlaviyoAccountName } from "app/utils/klaviyo-integration.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  const integration = await db.integration.findUnique({
    where: { shop_provider: { shop: session.shop, provider: "KLAVIYO" } },
  });

  if (!integration) {
    return { error: "Not connected" };
  }

  const accessToken = decrypt(integration.accessTokenEncrypted);
  const accountName = await fetchKlaviyoAccountName(accessToken);

  if (!accountName) {
    return { error: "Failed to refresh account info" };
  }

  await db.integration.update({
    where: { id: integration.id },
    data: { accountName },
  });

  return { success: true, accountName };
};