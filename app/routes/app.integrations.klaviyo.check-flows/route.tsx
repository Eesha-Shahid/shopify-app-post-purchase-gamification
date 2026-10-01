import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "app/shopify.server";
import db from "app/db.server";
import { getFlowInstallStatus } from "app/api";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  const status = await getFlowInstallStatus(session.shop);
  if (!status) {
    return { error: "Not connected or token refresh failed" };
  }

  const integration = await db.integration.findUnique({
    where: { shop_provider: { shop: session.shop, provider: "KLAVIYO" } },
  });

  const existingMetadata = (integration?.metadata as Record<string, unknown>) ?? {};

  await db.integration.update({
    where: { shop_provider: { shop: session.shop, provider: "KLAVIYO" } },
    data: {
      metadata: {
        ...existingMetadata,
        flowStatus: {
          creditsEarnedInstalled: status.creditsEarned.length > 0,
          prizeWonInstalled: status.prizeWon.length > 0,
          checkedAt: new Date().toISOString(),
        },
      },
    },
  });

  return { success: true, status };
};