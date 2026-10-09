import "dotenv/config";
import db from "app/db.server";
import { createInternalTestOrder } from "redis/api/shopify/order-and-prize.server";
import { buildGameLink } from "redis/utils";

const shop = process.argv[2];
const campaignId = Number(process.argv[3]);
if (!shop || !campaignId) {
  console.error("Usage: npx tsx create-test-order.ts <shop> <campaignId>");
  process.exit(1);
}

async function run() {
  const result = await createInternalTestOrder(shop, campaignId);

  if (!result) {
    console.log(`No active campaign for ${shop}.`);
  } else {
    const { gameToken, hmac } = result;
    const link = buildGameLink(shop, gameToken, hmac);
    console.log("Test order created. Game link:");
    console.log(link);
  }

  await db.$disconnect();
}

run();