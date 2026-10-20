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
import { SUPPORTED_PREVIEW_GAME_TYPES } from "app/constants";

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

    const campaign = await db.gamificationCampaign.findUnique({
      where: { id: campaignId },
      select: { gameType: true },
    });

    const gameConfig = campaign ? SUPPORTED_PREVIEW_GAME_TYPES[campaign.gameType] : undefined;
    if (!gameConfig) {
      log(ctx, "Skipped: unsupported game type for preview generation", {
        shop,
        campaignId,
        gameType: campaign?.gameType,
      });
      return { skipped: true, reason: "unsupported game type" };
    }

    let testOrder = await db.orderAndPrize.findFirst({
      where: { campaignID: campaignId, shop, isInternalTest: true },
    });

    if (!testOrder) {
      const created = await createInternalTestOrder(shop, campaignId);
      if (!created) {
        log(ctx, "Skipped: campaign not found", { shop, campaignId });
        return { skipped: true, reason: "campaign not found" };
      }
      testOrder = created.orderAndPrize;
    }

    const gameLink = buildGameLink(shop, testOrder.gameToken, testOrder.hmac);

    let succeeded = false;

    const browser = await chromium.launch({
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });
    try {
      const context = await browser.newContext({
        viewport: { width: 1100, height: 650 },
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();

      await page.goto(gameLink, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(5000); 
      await page.getByText("Start Game").click();
      await page.waitForTimeout(500);

      const box = page.locator(gameConfig.boxSelector).first();
      await box.waitFor({ state: "visible", timeout: 15000 });
      await box.hover();
      await page.waitForTimeout(1000);

      const gameContainer = page.locator(gameConfig.containerSelector);
      const screenshotBuffer = await gameContainer.screenshot();
      const fileName = `preview-campaign-${campaignId}.png`;
      const previewFile = new File(
        [new Uint8Array(screenshotBuffer)],
        fileName,
        { type: "image/png" },
      );
      log(ctx, "Preview generated", { shop, campaignId, fileName })

      log(ctx, "Uploading preview file on Shopify")
      const { admin } = await unauthenticated.admin(shop);
      const uploadResponse = await uploadFile(
        admin,
        previewFile,
        `Campaign ${campaignId} generated preview`,
        FileUploadType.Image,
      );
      const uploadResult = await uploadResponse.json();
      if (uploadResult.error) {
        error(ctx, "Failed to upload preview file on Shopify", uploadResult.error)
        throw new Error(uploadResult.error);
      }
      log(ctx, "Preview uploaded on Shopify", { uploadResult: uploadResult.data })

      // If this campaign already had a previously generated preview,
      // delete the old file before linking the new one — otherwise it
      // becomes an orphaned file in Shopify storage, never cleaned up.
      const existingCampaign = await db.gamificationCampaign.findUnique({
        where: { id: campaignId },
        select: { generatedPreviewImageID: true },
      });
      if (existingCampaign?.generatedPreviewImageID) {
        log(ctx, "Deleting previous preview file")
        await deleteFiles(admin, [existingCampaign.generatedPreviewImageID]);
        log(ctx, "Deleted previous preview file")
      }

      await db.gamificationCampaign.update({
        where: { id: campaignId },
        data: { generatedPreviewImageID: uploadResult.data.id },
      });

      log(ctx, "Preview saved", { shop, campaignId, fileId: uploadResult.data.id });
      succeeded = true;
      } finally {
        await browser.close();
        if (succeeded) {
          await db.orderAndPrize.delete({ where: { id: testOrder.id } });
        }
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