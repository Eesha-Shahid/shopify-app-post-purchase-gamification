import "dotenv/config";
import fs from "node:fs";
import { Resend } from "resend";
import db from "app/db.server";
import { buildGameLink, calculateCampaignStatus } from "redis/utils";

// One-off: email customers of v0d9g0-xr who still have unused credits in an active campaign.
// Usage: DOTENV_CONFIG_PATH=.env.production tsx scripts/send-silix-reminder.ts
// Needs only DATABASE_URL, RESEND_API_KEY and VITE_APP_URL in that env file.
const SHOP = process.env.REMINDER_SHOP ?? "v0d9g0-xr.myshopify.com";
const RESULTS_FILE = "silix-reminder-sent.json"; // one record per customer; a re-run skips the ones marked "sent"
const SUBJECT = "Your Silix Christmas Scratch Card Is Waiting 🎁";
const DELAY_MS = 600; // stay under Resend's rate limit

type Result = {
  customerID: string;
  customerName: string;
  customerEmail: string | null;
  orderNumber: string;
  orderID: string;
  credits: number;
  status: "sent" | "failed" | "no email";
  error?: string;
  at: string;
};

const resend = new Resend(process.env.RESEND_API_KEY);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const buildHtml = (firstName: string, link: string) => `
  <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.5;">
    <p>Hi ${escapeHtml(firstName)},</p>
    <p>Your order qualified for the Silix Christmas Scratch Card game, and you have already received scratch card chances.</p>
    <p>Click the button below to reveal your prize before the campaign ends on 28 December 2026:</p>
    <p>
      <a href="${link}" target="_blank"
        style="display: inline-block; background: #252829; color: #fff;
               padding: 10px 20px; border-radius: 5px; text-decoration: none; font-weight: bold;">
        Reveal Your Prize
      </a>
    </p>
    <p>Good luck,<br />Silix</p>
  </div>
`;

const ORDER_CUSTOMER_QUERY = `
  query OrderCustomer($id: ID!) {
    order(id: $id) {
      customer {
        displayName
        defaultEmailAddress { emailAddress }
      }
    }
  }`;

const shopifyQuery = async (
  accessToken: string,
  query: string,
  variables: Record<string, unknown> = {},
) => {
  const response = await fetch(
    `https://${SHOP}/admin/api/2025-10/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify({ query, variables }),
    },
  );
  const body = await response.json();
  // Shopify can return partial data next to field errors (protected customer data), so only fail without data.
  if (!response.ok || !body.data) {
    throw new Error(
      `Shopify request failed (HTTP ${response.status}): ${JSON.stringify(body.errors ?? body)}`,
    );
  }
  return body.data;
};

async function main() {
  console.log(`Database host: ${new URL(process.env.DATABASE_URL!).host}`);
  console.log(
    "Sending starts in 5 seconds. Press Ctrl+C now if this is not the right database.",
  );
  await sleep(5000);

  const campaigns = await db.gamificationCampaign.findMany({
    where: { shop: SHOP, deletedAt: null },
    select: { id: true, name: true, status: true, start: true, end: true },
  });
  const activeCampaigns = campaigns.filter(
    (c) =>
      calculateCampaignStatus(
        c.status,
        c.start.toISOString(),
        c.end?.toISOString() ?? null,
      ) === 1,
  );
  if (activeCampaigns.length === 0)
    throw new Error(`No active campaigns for ${SHOP}`);
  for (const c of activeCampaigns) {
    console.log(
      `Active campaign: ${c.name} (#${c.id}, ends ${c.end?.toISOString() ?? "never"})`,
    );
  }

  const session = await db.session.findFirst({
    where: { shop: SHOP, isOnline: false },
  });
  if (!session?.accessToken) throw new Error(`No offline session for ${SHOP}`);
  if (session.expires && session.expires < new Date()) {
    throw new Error(
      `The saved Shopify token for ${SHOP} expired on ${session.expires.toISOString()}. Open the app once on that store to renew it, then run the script again.`,
    );
  }
  const accessToken = session.accessToken;

  const shopData = await shopifyQuery(accessToken, `{ shop { name } }`);
  const storeName: string = shopData.shop.name;

  // Orders that still have credits left (0 = active, 3 = partially refunded)
  const orders = await db.orderAndPrize.findMany({
    where: {
      shop: SHOP,
      campaignID: { in: activeCampaigns.map((c) => c.id) },
      status: { in: [0, 3] },
      remainingCredit: { gt: 0 },
      isInternalTest: false,
    },
    select: {
      id: true,
      orderNumber: true,
      customerID: true,
      gameToken: true,
      hmac: true,
      remainingCredit: true,
    },
    orderBy: { createdAt: "desc" },
  });

  // One email per customer: their most recent order that still has credits left
  const byCustomer = new Map<string, (typeof orders)[number]>();
  for (const order of orders) {
    const key = order.customerID.toString();
    if (!byCustomer.has(key)) byCustomer.set(key, order);
  }
  console.log(
    `${orders.length} orders with unused credits, ${byCustomer.size} customers`,
  );

  const results: Result[] = fs.existsSync(RESULTS_FILE)
    ? JSON.parse(fs.readFileSync(RESULTS_FILE, "utf8"))
    : [];
  const saveResult = (result: Result) => {
    const index = results.findIndex((r) => r.customerID === result.customerID);
    if (index === -1) results.push(result);
    else results[index] = result;
    fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2));
  };

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const [customerID, order] of byCustomer) {
    if (
      results.some((r) => r.customerID === customerID && r.status === "sent")
    ) {
      skipped++;
      continue;
    }

    const orderData = await shopifyQuery(accessToken, ORDER_CUSTOMER_QUERY, {
      id: `gid://shopify/Order/${order.id}`,
    });
    const customer = orderData.order?.customer;
    const email: string | null =
      customer?.defaultEmailAddress?.emailAddress ?? null;
    const customerName: string = customer?.displayName?.trim() || "";
    const base = {
      customerID,
      customerName,
      customerEmail: email,
      orderNumber: order.orderNumber.toString(),
      orderID: order.id.toString(),
      credits: order.remainingCredit,
      at: new Date().toISOString(),
    };

    if (!email) {
      console.log(`SKIP order #${order.orderNumber}: no customer email`);
      saveResult({ ...base, status: "no email" });
      skipped++;
      continue;
    }

    const firstName = customerName.split(/\s+/)[0] || "there";
    const link = buildGameLink(SHOP, order.gameToken, order.hmac);

    const { error } = await resend.emails.send({
      from: `${storeName} <noreply@shopxr.org>`,
      to: email,
      subject: SUBJECT,
      html: buildHtml(firstName, link),
    });

    if (error) {
      failed++;
      console.error(`FAILED ${email}: ${error.message}`);
      saveResult({ ...base, status: "failed", error: error.message });
    } else {
      sent++;
      console.log(`SENT ${email}, order #${order.orderNumber}`);
      saveResult({ ...base, status: "sent" });
    }
    await sleep(DELAY_MS);
  }

  console.log(`Done. sent: ${sent}, failed: ${failed}, skipped: ${skipped}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
