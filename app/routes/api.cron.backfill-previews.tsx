import { LoaderFunctionArgs } from "react-router";
import db from "app/db.server";
import { previewGenerationQueue } from "redis/queue";
import { SUPPORTED_PREVIEW_GAME_TYPES } from "app/constants";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { startCronLog, successCronLog, failedCronLog } from "app/utils/cron";
import { authenticateCron } from "./api.cron.sync-analytics";

export const action = async ({ request }: LoaderFunctionArgs) => {
  console.log("[backfill-previews] action invoked", {
    url: request.url,
    method: request.method,
    hasSecretHeader: request.headers.has("x-cron-secret"),
  });

  try {
    const [authenticate] = await resolveAll([authenticateCron(request)]);
    console.log("[backfill-previews] auth result", {
      success: !authenticate.error,
      error: authenticate.error,
    });
    if (authenticate.error) throw new Error(authenticate.error);

    const now = new Date();
    const cronLog = await startCronLog(
      "BACKFILL_PREVIEW_GENERATION",
      now.getFullYear(),
      now.getMonth() + 1,
    );

    const eligibleCampaigns = await db.gamificationCampaign.findMany({
      where: {
        status: 1,
        deletedAt: null,
        gameVisualsEnabled: true,
        gameType: { in: Object.keys(SUPPORTED_PREVIEW_GAME_TYPES).map(Number) },
      },
      select: { id: true, shop: true },
    });
    console.log("[backfill-previews] eligible campaigns found", {
      count: eligibleCampaigns.length,
    });

    const results: {
      campaignId: number;
      shop: string;
      queued: boolean;
      error?: string;
    }[] = [];

    for (const campaign of eligibleCampaigns) {
      console.log("[backfill-previews] queuing campaign", {
        campaignId: campaign.id,
        shop: campaign.shop,
      });
      try {
        await previewGenerationQueue.add(
          "generate-preview",
          { shop: campaign.shop, campaignId: campaign.id },
          {
            jobId: `preview-${campaign.shop}-${campaign.id}-${Date.now()}`,
            attempts: 3,
            backoff: { type: "exponential", delay: 5000 },
          },
        );
        results.push({ campaignId: campaign.id, shop: campaign.shop, queued: true });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.log("[backfill-previews] queue failed for campaign", {
          campaignId: campaign.id,
          shop: campaign.shop,
          error: errMsg,
        });
        results.push({
          campaignId: campaign.id,
          shop: campaign.shop,
          queued: false,
          error: errMsg,
        });
      }
    }

    const failedCount = results.filter((r) => !r.queued).length;
    console.log("[backfill-previews] complete", {
      total: results.length,
      failed: failedCount,
    });

    if (failedCount > 0) {
      await failedCronLog(
        cronLog.id,
        `${failedCount} of ${results.length} campaigns failed to queue`,
      );
    } else {
      await successCronLog(
        cronLog.id,
        `Queued ${results.length} campaign(s) for preview generation`,
      );
    }

    return prepareSuccessResponse(
      results,
      "Preview Generation Backfill Queued Successfully",
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("[backfill-previews] fatal error", errMsg);
    return prepareFailedResponse(errMsg, "Failed to Backfill Preview Generation", 500);
  }
};