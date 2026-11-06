import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { methodNotAllowed } from "app/utils/method-not-allowed.server";

export const loader = ({ request }: { request: Request }) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  await db.shop.upsert({
    where: { domain: session.shop },
    update: { hasSeenWelcomePopup: true },
    create: { domain: session.shop, hasSeenWelcomePopup: true },
  });

  return new Response(null, { status: 200 });
};