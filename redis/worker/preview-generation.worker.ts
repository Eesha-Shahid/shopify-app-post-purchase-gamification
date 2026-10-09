import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { chromium } from "playwright";
import { redis } from "../client";
import { QUEUE_SUFFIX } from "../queue-env";
import { createInternalTestOrder } from "redis/api/shopify/order-and-prize.server";
import { buildGameLink } from "redis/utils";
import { deleteFiles, uploadFile } from "app/api/file.server";
import { FileUploadType } from "app/constants/enums";
import { log, error } from "app/utils/logger";
import db from "app/db.server";
import { unauthenticated } from "app/shopify.server";

interface PreviewGenerationJobData {
  shop: string;
  campaignId: number;
}

const worker = new Worker<PreviewGenerationJobData>(
  `preview-generation${QUEUE_SUFFIX}`,
  async (job: Job<PreviewGenerationJobData>) => {
    const ctx = "worker/preview-generation.worker.ts";
    const { shop, campaignId } = job.data;

    log(ctx, "Processing preview generation job", { shop, campaignId, attempt: job.attemptsMade + 1 });

    const testOrder = await createInternalTestOrder(shop, campaignId);
    if (!testOrder) {
      log(ctx, "Skipped: campaign not found", { shop, campaignId });
      return { skipped: true, reason: "campaign not found" };
    }

    const { gameToken, hmac } = testOrder;
    const gameLink = buildGameLink(shop, gameToken, hmac);

    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({
        viewport: { width: 700, height: 900 },
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();

      await page.goto(gameLink, { waitUntil: "domcontentloaded" });
      await page.getByText("Start Game").click();
      await page.waitForTimeout(500);

      const box = page.locator(".treasure-box").first();
      await box.waitFor({ state: "visible", timeout: 15000 });
      await box.hover();
      await page.waitForTimeout(1000);

      const gameContainer = page.locator("#treasure-box-game-root");
      const screenshotBuffer = await gameContainer.screenshot();
      const previewFile = new File(
        [new Uint8Array(screenshotBuffer)],
        `preview-${campaignId}.png`,
        { type: "image/png" },
      );

      const { admin } = await unauthenticated.admin(shop);
      const uploadResponse = await uploadFile(
        admin,
        previewFile,
        `${campaignId} generated preview`,
        FileUploadType.Image,
      );
      const uploadResult = await uploadResponse.json();
      if (uploadResult.error) throw new Error(uploadResult.error);

      // If this campaign already had a previously generated preview,
      // delete the old file before linking the new one — otherwise it
      // becomes an orphaned file in Shopify storage, never cleaned up.
      const existingCampaign = await db.gamificationCampaign.findUnique({
        where: { id: campaignId },
        select: { generatedPreviewImageID: true },
      });
      if (existingCampaign?.generatedPreviewImageID) {
        await deleteFiles(admin, [existingCampaign.generatedPreviewImageID]);
      }

      await db.gamificationCampaign.update({
        where: { id: campaignId },
        data: { generatedPreviewImageID: uploadResult.data.id },
      });

      log(ctx, "Preview generated and saved", { shop, campaignId, fileId: uploadResult.data.id });
    } finally {
      await browser.close();
      await db.orderAndPrize.delete({ where: { id: testOrder.orderAndPrize.id } });
    }

    return { done: true, campaignId };
  },
  { connection: redis, concurrency: 2 },
);

worker.on("completed", (job) => {
  log("PREVIEW-GENERATION", "completed", { jobId: job.id, result: job.returnvalue });
});

worker.on("failed", (job, err) => {
  error("PREVIEW-GENERATION", `failed: ${err?.message}`, {
    jobId: job?.id,
    shop: job?.data?.shop,
    campaignId: job?.data?.campaignId,
    attemptsMade: job?.attemptsMade,
  });
});

export default worker;