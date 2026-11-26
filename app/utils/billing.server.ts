import prisma from "app/db.server";
import { authenticate } from "app/shopify.server";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Days left in the shop's one-time 7-day trial, rounded up so a partial
 * day still counts as a full day of access. Returns 0 once trialEndsAt
 * has passed, or if the shop has no trial window recorded at all.
 */
export function getRemainingTrialDays(trialEndsAt: Date | null): number {
  if (!trialEndsAt) return 0;
  const msRemaining = trialEndsAt.getTime() - Date.now();
  if (msRemaining <= 0) return 0;
  return Math.ceil(msRemaining / MS_PER_DAY);
}

/** Whether the shop is still inside its trial window right now. */
export function isWithinTrial(trialEndsAt: Date | null): boolean {
  if (!trialEndsAt) return false;
  return trialEndsAt.getTime() > Date.now();
}

type AdminRedirect = Awaited<
  ReturnType<typeof authenticate.admin>
>["redirect"];

export async function redirectToPricingPlans(
  shopDomain: string,
  redirectFn: AdminRedirect,
) {
  const shopRecord = await prisma.shop.findUnique({
    where: { domain: shopDomain },
    select: { trialEndsAt: true },
  });
  const stillInCustomTrial =
    shopRecord?.trialEndsAt != null && shopRecord.trialEndsAt > new Date();
  if (stillInCustomTrial) {
    throw new Response(
      "Billing setup is temporarily unavailable, please try again shortly.",
      { status: 503 },
    );
  }

  const storeHandle = shopDomain.replace(".myshopify.com", "");
  return redirectFn(
    `https://admin.shopify.com/store/${storeHandle}/charges/${process.env.SHOPIFY_ADMIN_APP_SLUG}/pricing_plans`,
    { target: "_top" },
  );
}