import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { methodNotAllowed } from "app/utils/method-not-allowed.server";
import { removeContactFromSegment, sendResendEvent, setContactLifecycleStatus } from "redis/api/resend/resend-audience.server";
import { log } from "app/utils/logger";
import { resolveEmailRecipient } from "app/utils";

export const loader = ({ request }: LoaderFunctionArgs) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks.app.uninstalled";
  const { shop, session, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // Webhook requests can trigger multiple times and after an app has already
  // been uninstalled. If this webhook already ran, the session may have
  // been deleted previously.
  if (session) {
    log(ctx, `Deleting ${session.id} session for ${shop}`);
    await db.session.deleteMany({ where: { shop } });
  }

  // Atomic claim: only the delivery that actually flips uninstalledAt
  // from null → now proceeds to send the goodbye email / audience add.
  // Any concurrent/retried delivery gets claimed.count === 0 and exits.
  const claimed = await db.shop.updateMany({
    where: { domain: shop, uninstalledAt: null },
  data: {
    uninstalledAt: new Date(),
    // Reset the welcome-popup flag here too, so a shop that reinstalls
    // later gets the onboarding popup again. Folded into the same
    // write as the atomic claim — no need for a second round trip,
    // and this also means a retried/duplicate webhook delivery no
    // longer re-resets the flag pointlessly.
    hasSeenWelcomePopup: false,
  },
  });
  log(ctx, `Claimed ${claimed.count} Shop row(s) for ${shop}`);

  if (claimed.count === 0) {
    // No Shop row yet (legacy shop pre-dating this feature), or
    // another delivery already claimed this uninstall — nothing to do.
    await db.shop.upsert({
      where: { domain: shop },
      update: {},
      create: { domain: shop, uninstalledAt: new Date() },
    });
    log(ctx, `Upserted Shop row for ${shop}`);
    return new Response();
  }

  const existing = await db.shop.findUnique({ where: { domain: shop } });
  const email = existing?.contactEmail ?? null;
  const firstName = existing?.firstName ?? undefined;
  const lastName = existing?.lastName ?? undefined;
  log(
    ctx,
    `Existing Shop row for ${shop}: email=${email}, firstName=${firstName}, lastName=${lastName}`,
  );

  if (email) {
    const recipientEmail = resolveEmailRecipient(email);
    const isProduction = process.env.NODE_ENV === "production";
    const uninstallEventName = isProduction
      ? "shop_uninstalled"
      : "shop_uninstalled_staging";

    log(ctx, `Sending ${uninstallEventName} event to Resend for ${shop}`);
    await sendResendEvent(uninstallEventName, {
      email: recipientEmail,
      shop,
      firstName: firstName ?? "there",
    });
    // Segment removal moves a contact out of a real nurture-sequence
    // segment — production-only
    if (isProduction) {
      await removeContactFromSegment(
        process.env.RESEND_WELCOME_AUDIENCE_ID!,
        recipientEmail,
      );
    }
    await setContactLifecycleStatus(recipientEmail, "uninstalled");
  }

  // Atomic claim: only the delivery that actually flips uninstalledAt
  // from null → now proceeds to send the goodbye email / audience add.
  // Any concurrent/retried delivery gets claimed.count === 0 and exits.
  const claimed = await db.shop.updateMany({
    where: { domain: shop, uninstalledAt: null },
  data: {
    uninstalledAt: new Date(),
    // Reset the welcome-popup flag here too, so a shop that reinstalls
    // later gets the onboarding popup again. Folded into the same
    // write as the atomic claim — no need for a second round trip,
    // and this also means a retried/duplicate webhook delivery no
    // longer re-resets the flag pointlessly.
    hasSeenWelcomePopup: false,
  },
  });
  log(ctx, `Claimed ${claimed.count} Shop row(s) for ${shop}`);

  if (claimed.count === 0) {
    // No Shop row yet (legacy shop pre-dating this feature), or
    // another delivery already claimed this uninstall — nothing to do.
    await db.shop.upsert({
      where: { domain: shop },
      update: {},
      create: { domain: shop, uninstalledAt: new Date() },
    });
    log(ctx, `Upserted Shop row for ${shop}`);
    return new Response();
  }

  const existing = await db.shop.findUnique({ where: { domain: shop } });
  const email = existing?.contactEmail ?? null;
  const firstName = existing?.firstName ?? undefined;
  const lastName = existing?.lastName ?? undefined;
  log(
    ctx,
    `Existing Shop row for ${shop}: email=${email}, firstName=${firstName}, lastName=${lastName}`,
  );

  if (email) {
    const recipientEmail = resolveEmailRecipient(email);
    const isProduction = process.env.NODE_ENV === "production";
    const uninstallEventName = isProduction
      ? "shop_uninstalled"
      : "shop_uninstalled_staging";

    log(ctx, `Sending ${uninstallEventName} event to Resend for ${shop}`);
    await sendResendEvent(uninstallEventName, {
      email: recipientEmail,
      shop,
      firstName: firstName ?? "there",
    });
    // Segment removal moves a contact out of a real nurture-sequence
    // segment — production-only
    if (isProduction) {
      await removeContactFromSegment(
        process.env.RESEND_WELCOME_AUDIENCE_ID!,
        recipientEmail,
      );
    }
    await setContactLifecycleStatus(recipientEmail, "uninstalled");
  }

  return new Response();
};
