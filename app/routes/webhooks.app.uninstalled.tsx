import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { methodNotAllowed } from "app/utils/method-not-allowed.server";
import { emailQueue } from "redis/queue";
import { EmailJobData } from "redis/types";
import { addContactToAudience } from "redis/api/resend/resend-audience.server";

export const loader = ({ request }: LoaderFunctionArgs) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // Webhook requests can trigger multiple times and after an app has already
  // been uninstalled. If this webhook already ran, the session may have
  // been deleted previously.
  if (session) {
    await db.session.deleteMany({ where: { shop } });
  }

  const existing = await db.shopInstall.findUnique({ where: { shop } });
  const alreadyHandled = existing?.uninstalledAt != null;

  if (!alreadyHandled) {
    const email = existing?.email ?? null;
    const firstName = existing?.firstName ?? undefined;
    const lastName = existing?.lastName ?? undefined;

    await db.shopInstall.upsert({
      where: { shop },
      update: { uninstalledAt: new Date() },
      create: { shop, uninstalledAt: new Date() },
    });

    if (email) {
      await addContactToAudience(process.env.RESEND_CHURNED_AUDIENCE_ID!, {
        email,
        firstName,
        lastName,
      });

      await emailQueue.add("app-goodbye", {
        type: "app-goodbye",
        recipient: { name: firstName ?? "there", email },
        shop,
      } as EmailJobData);
    }
  }

  return new Response();
};