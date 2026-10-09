import "dotenv/config";
import db from "app/db.server";
import { createGamificationCampaign } from "app/api";
import { previewGenerationQueue } from "redis/queue";
import { unauthenticated } from "app/shopify.server";
import { resolveAll } from "redis/utils";

const shop = process.argv[2];
if (!shop) {
  console.error("Usage: npx tsx test-campaign-and-queue.ts <shop>");
  process.exit(1);
}

async function run() {
  console.log("Step 1: Getting admin context...");
  const { admin } = await unauthenticated.admin(shop);
  console.log("  OK");

  console.log("Step 2: Creating campaign...");
  const now = new Date();
  const start = now.toISOString();
  const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const [response] = await resolveAll([
    createGamificationCampaign(
    admin,
    shop,
    "UTC",
    {
      name: "TEST - Queue Script (delete me)",
      status: 1,
      gameType: 1,
      creditPerAmount: 100,
      start,
      end,
      gameVisualsEnabled: true,
      // These would normally be real uploaded File objects — leaving
      // visuals off here keeps this script simple, since the point is
      // testing campaign creation + queueing, not real image upload.
      // If the real bug is specifically in visuals-enabled creation,
      // this test won't catch it — worth saying so plainly rather
      // than silently testing a narrower path than intended.
      prizes: [
        {
          name: "Test Prize",
          type: 4,
          winningProbabilityMode: 1,
          winningProbabilityValue: 100,
          imageFile: { id: null, url: null },
        },
      ],
    } as never,
  )
  ])

  if (response.error) {
    console.error("  FAILED:", response.error);
    await db.$disconnect();
    process.exit(1);
  }

  const campaign = response.data;
  console.log("  OK, created campaign id:", campaign.id);

  console.log("Step 3: Queueing preview generation job...");
  const job = await previewGenerationQueue.add(
    "generate-preview",
    { shop, campaignId: campaign.id },
    {
      jobId: `preview-${shop}-${campaign.id}-test`,
      attempts: 1, // no retries for a test run, fail fast and loud
    },
  );
  console.log("  OK, job id:", job.id);

  console.log("\nDone. Watch your worker logs now — this should trigger preview-generation.worker.ts.");
  console.log(`Campaign id ${campaign.id} is a real row — delete it manually once you're done testing.`);

  await db.$disconnect();
}

run().catch(async (err) => {
  console.error("Script threw:", err);
  await db.$disconnect();
  process.exit(1);
});