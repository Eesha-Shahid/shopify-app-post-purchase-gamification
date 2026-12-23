import { extractPrismaError, HttpError } from "app/utils/error";
import { deleteFiles, uploadFile } from "app/api";
import { FileUploadType, PrismaErrorType } from "app/constants/enums";
import db from "../db.server";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { STATUS_LABELS } from "app/constants";

import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  calculateCampaignStatus,
  resolveGameVisualsForSave,
} from "app/utils";
import { areOverlappingDates } from "app/utils/date";
import {
  CustomFile,
  ICouponAutoGenerateConfig,
  IGamificationCampaign,
  IPrize,
} from "app/definitions/types";
import { error, log } from "app/utils/logger";
import { Prisma } from "@prisma/client";

const toJsonInput = (value: unknown) =>
  value == null ? Prisma.JsonNull : (value as Prisma.InputJsonValue);

const getGamificationCampaigns = async (
  shop: string,
  includeDeleted: boolean = false,
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    const campaigns = await db.gamificationCampaign.findMany({
      where: {
        shop,
        ...(includeDeleted ? {} : { deletedAt: null }),
      },
      include: { prizes: { include: { imageFile: true } } },
      orderBy: {
        createdAt: "desc",
      },
    });

    const data = campaigns.map((campaign) => ({
      ...campaign,
      status: calculateCampaignStatus(
        campaign.status,
        campaign.start as unknown as string,
        campaign.end as unknown as string,
      ),
      prizes: campaign?.prizes.map((prize) => ({
        ...prize,
        products: (prize.products ?? []).map((productID) => Number(productID)),
        winningProbability: {
          mode: prize.winningProbabilityMode,
          value: prize.winningProbabilityValue,
        },
      })),
    }));

    return prepareSuccessResponse(
      data,
      "Gamification Campaigns Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetch Gamification Campaigns",
    );
  }
};

// Only fetches non-deleted
const getGamificationCampaignById = async (
  shop: string,
  campaignID: number,
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
    const campaign = await db.gamificationCampaign.findFirst({
      where: { id: campaignID, shop, deletedAt: null },
      include: {
        prizes: {
          where: { deletedAt: null },
          orderBy: { id: "asc" },
          include: {
            imageFile: true,
          },
        },
        backgroundImage: true,
        backgroundImageMobile: true,
        giftBoxClosedImage: true,
        giftBoxOpenImage: true,
      },
    });

    if (!campaign) throw new HttpError("Gamification Campaign Not Found", 404);

    const data = {
      ...campaign,
      status: calculateCampaignStatus(
        campaign.status,
        campaign.start as unknown as string,
        campaign.end as unknown as string,
      ),
      prizes: campaign?.prizes.map((prize) => ({
        ...prize,
        couponMode: prize.couponMode ?? "MANUAL",
        couponAutoGenerate: prize.couponAutoGenerate as ICouponAutoGenerateConfig | null,
        products: (prize.products ?? []).map((productID) => Number(productID)),
        winningProbability: {
          mode: prize.winningProbabilityMode,
          value: prize.winningProbabilityValue,
        },
      })),
    };

    return prepareSuccessResponse(
      data,
      "Gamification Campaign Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetch Gamification Campaign",
    );
  }
};

const getActiveGamificationCampaign = async (shop: string) => {
  try {
    const [campaigns] = await resolveAll([getGamificationCampaigns(shop)]);
    if (campaigns.error) throw new Error(campaigns.error);

    const activeCampaign = (campaigns.data as IGamificationCampaign[]).find(
      (campaign) =>
        calculateCampaignStatus(
          campaign.status,
          campaign.start as string,
          campaign.end,
        ) === 1,
    );

    if (activeCampaign) {
      activeCampaign.prizes = activeCampaign.prizes?.filter(
        (prize: IPrize) => prize.deletedAt === null,
      );
    }
    return prepareSuccessResponse(
      activeCampaign ?? null,
      "Current Gamification Campaign Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetch Current Gamification Campaign",
    );
  }
};

const createGamificationCampaign = async (
  admin: AdminApiContext,
  shop: string,
  ianaTimezone: string,
  campaign: Omit<
    IGamificationCampaign,
    "id" | "startDate" | "startTime" | "endDate" | "endTime" | "prizes"
  > & {
    prizes: (Omit<IPrize, "winningProbability"> & {
      winningProbabilityMode: number;
      winningProbabilityValue: number;
    })[];
  },
): Promise<Response> => {
  try {
    const [existingCampaigns] = await resolveAll([
      getGamificationCampaigns(shop),
    ]);
    if (existingCampaigns.error) throw new Error(existingCampaigns.error);

    if (campaign.status !== 2) {
      const conflictingCampaign = existingCampaigns.data.find(
        (existing: IGamificationCampaign) =>
          existing.status !== 2 && // skip existing drafts
          areOverlappingDates(
            campaign.start!,
            campaign.end as string,
            existing.start!,
            existing.end as string,
          ),
      );

      if (conflictingCampaign) {
        const conflictingStatus =
          STATUS_LABELS[
            calculateCampaignStatus(
              conflictingCampaign.status,
              conflictingCampaign.start as unknown as string,
              conflictingCampaign.end as unknown as string,
            )
          ];

        throw new HttpError(
          `The selected campaign period overlaps with another ${conflictingStatus} 
            campaign (${(conflictingCampaign as IGamificationCampaign).name}). 
            Only 1 campaign can be active during the same scheduled period.\n\n
            To save this campaign, set the Status to “Draft” and save it first. 
            Then update the schedule period of the other active campaign before 
            returning to activate this campaign.`,
          400,
        );
      }
    }

    const processedPrizes = await Promise.all(
      campaign.prizes.map(async (prize) => {
        let uploadedImg: { id: string; url: string } | null = null;

        if (prize.imageFile?.url) {
          const [imgResponse] = await resolveAll([
            uploadFile(
              admin,
              (prize.imageFile as CustomFile).url as File,
              "Image File",
              FileUploadType.Image,
            ),
          ]);

          if (imgResponse.error) {
            throw new Error(imgResponse.error);
          }
          uploadedImg = imgResponse.data;
        }

        return {
          ...prize,
          couponAutoGenerate: toJsonInput(
            (prize as { couponAutoGenerate?: unknown }).couponAutoGenerate,
          ),
          imageFile: uploadedImg ? { connect: uploadedImg } : undefined,
        };
      }),
    );

    const { eligible, values: visuals } = resolveGameVisualsForSave(campaign);

    const uploadIfEligible = async (file: CustomFile | null) => {
      if (!eligible || !file?.url || !(file.url instanceof File)) return null;
      const [uploaded] = await resolveAll([
        uploadFile(admin, file.url as File, "Image File", FileUploadType.Image),
      ]);
      if (uploaded.error) throw new Error(uploaded.error);
      return uploaded.data as { id: string; url: string };
    };

    const [uploadedBg, uploadedBgMobile, uploadedClosed, uploadedOpen] =
      await Promise.all([
        uploadIfEligible(visuals.backgroundImage),
        uploadIfEligible(visuals.backgroundImageMobile),
        uploadIfEligible(visuals.giftBoxClosedImage),
        uploadIfEligible(visuals.giftBoxOpenImage),
      ]);

    const result = await db.gamificationCampaign.create({
      data: {
        shop: shop,
        name: campaign.name,
        start: campaign.start as string,
        end: campaign.end as string | null,
        gameType: campaign.gameType,
        status: campaign.status,
        creditPerAmount: campaign.creditPerAmount as number,
        maxCredit: (campaign.maxCredit as number | null | undefined) ?? null,
        excludePosOrders: campaign.excludePosOrders ?? false,
        prizes: { create: processedPrizes },
        ordersAndPrizes: { create: [] },
        scopedResources:
          campaign.scopedResources == null
            ? Prisma.JsonNull
            : (campaign.scopedResources as unknown as Prisma.InputJsonValue),
        scopeType: campaign.scopeType ?? "ALL",
        gameVisualsEnabled: visuals.gameVisualsEnabled,
        backgroundImage: uploadedBg
          ? { connect: { id: uploadedBg.id } }
          : undefined,
        backgroundImageMobile: uploadedBgMobile
          ? { connect: { id: uploadedBgMobile.id } }
          : undefined,
        giftBoxClosedImage: uploadedClosed
          ? { connect: { id: uploadedClosed.id } }
          : undefined,
        giftBoxOpenImage: uploadedOpen
          ? { connect: { id: uploadedOpen.id } }
          : undefined,
        textFont: visuals.textFont,
        buttonTextFont: visuals.buttonTextFont,
        congratsMessageColorEnabled: visuals.congratsMessageColorEnabled,
        congratsMessageColor: visuals.congratsMessageColor,
        playAgainTextColorEnabled: visuals.playAgainTextColorEnabled,
        playAgainTextColor: visuals.playAgainTextColor,
        playAgainButtonColorEnabled: visuals.playAgainButtonColorEnabled,
        playAgainButtonColor: visuals.playAgainButtonColor,
        playAgainButtonBorderColorEnabled:
          visuals.playAgainButtonBorderColorEnabled,
        playAgainButtonBorderColor: visuals.playAgainButtonBorderColor,
      },
    });

    return prepareSuccessResponse(
      result,
      "Gamification Campaign Created Successfully",
    );
  } catch (error: unknown) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    if (
      error instanceof Error &&
      error.name === PrismaErrorType.ValidationError
    ) {
      return prepareFailedResponse(
        extractPrismaError(error.message),
        "Failed to Create Gamification Campaign",
      );
    }
    return prepareFailedResponse(
      error,
      "Failed to Create Gamification Campaign",
    );
  }
};

const updateGamificationCampaign = async (
  admin: AdminApiContext,
  shop: string,
  campaign: Omit<
    IGamificationCampaign,
    "startDate" | "startTime" | "endDate" | "endTime" | "prizes"
  > & {
    prizes: (Omit<IPrize, "winningProbability"> & {
      winningProbabilityMode: number;
      winningProbabilityValue: number;
    })[];
  },
): Promise<Response> => {
  try {
    const [existingCampaigns] = await resolveAll([
      getGamificationCampaigns(shop),
    ]);
    if (existingCampaigns.error) throw new Error(existingCampaigns.error);

    if (campaign.status !== 2) {
      const conflictingCampaign = existingCampaigns.data.find(
        (existing: IGamificationCampaign) =>
          existing.status !== 2 &&
          existing.id !== campaign.id &&
          areOverlappingDates(
            campaign.start!,
            campaign.end as string,
            existing.start!,
            existing.end as string,
          ),
      );
      if (conflictingCampaign) {
        const conflictingStatus =
          STATUS_LABELS[
            calculateCampaignStatus(
              conflictingCampaign.status,
              conflictingCampaign.start as unknown as string,
              conflictingCampaign.end as unknown as string,
            )
          ];

        throw new HttpError(
          `The selected campaign period overlaps with another ${conflictingStatus} 
            campaign (${(conflictingCampaign as IGamificationCampaign).name}). 
            Only 1 campaign can be active during the same scheduled period.\n\n
            To save this campaign, set the Status to “Draft” and save it first. 
            Then update the schedule period of the other active campaign before 
            returning to activate this campaign.`,
          400,
        );
      }
    }

    const [existingCampaign] = await resolveAll([
      getGamificationCampaignById(shop, campaign.id),
    ]);
    if (existingCampaign.error) throw new Error(existingCampaign.error);

    const updatedIds = new Set(
      (campaign.prizes as unknown as IPrize[])
        .filter((prize) => prize.id)
        .map((prize) => prize.id!),
    );
    const previousIds = new Set(
      (existingCampaign.data.prizes as IPrize[]).map((prize) => prize.id),
    );
    const fileIdsToDelete: string[] = [];

    const processedPrizes = await Promise.all(
      campaign.prizes.map(async (prize) => {
        let uploadedImg: { id: string; url: string } | null = null;
        const fileData = prize.imageFile as CustomFile;

        if (fileData.url && fileData.url instanceof File) {
          if (fileData.id) {
            fileIdsToDelete.push(fileData.id as string);
          }
          const [uploadedFile] = await resolveAll([
            uploadFile(
              admin,
              fileData.url as File,
              "Image File",
              FileUploadType.Image,
            ),
          ]);

          if (uploadedFile.error) throw new Error(uploadedFile.error);
          uploadedImg = uploadedFile.data;
        }

        return {
          ...prize,
          couponAutoGenerate: toJsonInput(
            (prize as { couponAutoGenerate?: unknown }).couponAutoGenerate,
          ),
          imageFileID: uploadedImg?.id ?? fileData.id ?? undefined,
        };
      }),
    );

    const toCreate = processedPrizes
      .filter((prize) => !prize.id || !previousIds.has(prize.id))
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .map(({ id, imageFileID, ...rest }) => ({
        ...rest,
        imageFile: imageFileID ? { connect: { id: imageFileID } } : undefined,
      }));

    const existingPrizesMap = new Map<
      number,
      Omit<IPrize, "winningProbability"> & {
        winningProbabilityMode: number;
        winningProbabilityValue: number;
      }
    >(
      (
        existingCampaign.data.prizes as (Omit<IPrize, "winningProbability"> & {
          winningProbabilityMode: number;
          winningProbabilityValue: number;
        })[]
      ).map((p) => [p.id, p]),
    );

    const toUpdate = processedPrizes
      .filter((prize) => prize.id && previousIds.has(prize.id))
      .map((prize) => {
        const { id, imageFileID, ...rest } = prize;
        return {
          where: { id: id! },
          data: {
            ...rest,
            imageFile: imageFileID
              ? { connect: { id: imageFileID } }
              : { disconnect: true },
          },
        };
      });

    const toSoftDelete = (existingCampaign.data.prizes as IPrize[])
      .filter((prize) => !updatedIds.has(prize.id))
      .map((prize) => {
        if (prize.imageFile?.id) fileIdsToDelete.push(prize.imageFile.id);
        return {
          where: { id: prize.id! },
          data: { deletedAt: new Date() },
        };
      });

    const { eligible, values: visuals } = resolveGameVisualsForSave(campaign);

    // eslint-disable-next-line prefer-const
    let visualFileIdsToDelete: string[] = [];

    const uploadOrKeepIfEligible = async (
      incoming: CustomFile | null,
      existingId: string | undefined,
    ) => {
      if (!eligible) {
        if (existingId) visualFileIdsToDelete.push(existingId);
        return { connect: undefined, disconnect: Boolean(existingId) };
      }

      if (incoming?.url instanceof File) {
        if (existingId) visualFileIdsToDelete.push(existingId);
        const [uploaded] = await resolveAll([
          uploadFile(
            admin,
            incoming.url as File,
            "Image File",
            FileUploadType.Image,
          ),
        ]);
        if (uploaded.error) throw new Error(uploaded.error);
        return { connect: { id: uploaded.data.id }, disconnect: false };
      }

      if (incoming === null && existingId) {
        visualFileIdsToDelete.push(existingId);
        return { connect: undefined, disconnect: true };
      }

      return { connect: undefined, disconnect: false };
    };

    const [bgResult, bgMobileResult, closedResult, openResult] =
      await Promise.all([
        uploadOrKeepIfEligible(
          visuals.backgroundImage,
          existingCampaign.data.backgroundImage?.id,
        ),
        uploadOrKeepIfEligible(
          visuals.backgroundImageMobile,
          existingCampaign.data.backgroundImageMobile?.id,
        ),
        uploadOrKeepIfEligible(
          visuals.giftBoxClosedImage,
          existingCampaign.data.giftBoxClosedImage?.id,
        ),
        uploadOrKeepIfEligible(
          visuals.giftBoxOpenImage,
          existingCampaign.data.giftBoxOpenImage?.id,
        ),
      ]);

    const previousRawStatus = (
      await db.gamificationCampaign.findUnique({
        where: { id: campaign.id },
        select: { status: true },
      })
    )?.status;

    const becameActive =
      campaign.status === 1 && existingCampaign.data.status !== 1;

    const wasEligible =
      existingCampaign.data.gameVisualsEnabled &&
      (existingCampaign.data.gameType === 1 ||
        existingCampaign.data.gameType === 2);
      
    const gameTypeChanged = campaign.gameType !== existingCampaign.data.gameType;
    const becameIneligible = wasEligible && !eligible;

    if (
      (gameTypeChanged || becameIneligible) &&
      existingCampaign.data.generatedPreviewImageID
    ) {
      fileIdsToDelete.push(existingCampaign.data.generatedPreviewImageID);
    }

    const visualsRelevantToPreviewChanged =
      (eligible && !wasEligible) || // newly enabled/eligible
      becameActive ||
      gameTypeChanged ||
      Boolean(bgResult.connect || bgResult.disconnect) ||
      Boolean(closedResult.connect || closedResult.disconnect) ||
      visuals.textFont !== existingCampaign.data.textFont;

    const result = await db.gamificationCampaign.update({
      where: { id: campaign.id, deletedAt: null },
      data: {
        name: campaign.name,
        start: campaign.start as string,
        end: campaign.end as string | null,
        gameType: campaign.gameType,
        status: campaign.status,
        creditPerAmount: campaign.creditPerAmount as number,
        maxCredit: (campaign.maxCredit as number | null | undefined) ?? null,
        excludePosOrders: campaign.excludePosOrders ?? false,
        scopeType: campaign.scopeType ?? "ALL",
        scopedResources:
          campaign.scopedResources == null
            ? Prisma.JsonNull
            : (campaign.scopedResources as unknown as Prisma.InputJsonValue),
        prizes: {
          create: toCreate,
          update: [...toUpdate, ...toSoftDelete],
        },
        gameVisualsEnabled: visuals.gameVisualsEnabled,
        generatedPreviewImage: gameTypeChanged || becameIneligible 
          ? { disconnect: true } 
          : undefined,
        backgroundImage: bgResult.connect
          ? { connect: bgResult.connect }
          : bgResult.disconnect
            ? { disconnect: true }
            : undefined,
        backgroundImageMobile: bgMobileResult.connect
          ? { connect: bgMobileResult.connect }
          : bgMobileResult.disconnect
            ? { disconnect: true }
            : undefined,
        giftBoxClosedImage: closedResult.connect
          ? { connect: closedResult.connect }
          : closedResult.disconnect
            ? { disconnect: true }
            : undefined,
        giftBoxOpenImage: openResult.connect
          ? { connect: openResult.connect }
          : openResult.disconnect
            ? { disconnect: true }
            : undefined,
        textFont: visuals.textFont,
        buttonTextFont: visuals.buttonTextFont,
        congratsMessageColorEnabled: visuals.congratsMessageColorEnabled,
        congratsMessageColor: visuals.congratsMessageColor,
        playAgainTextColorEnabled: visuals.playAgainTextColorEnabled,
        playAgainTextColor: visuals.playAgainTextColor,
        playAgainButtonColorEnabled: visuals.playAgainButtonColorEnabled,
        playAgainButtonColor: visuals.playAgainButtonColor,
        playAgainButtonBorderColorEnabled:
          visuals.playAgainButtonBorderColorEnabled,
        playAgainButtonBorderColor: visuals.playAgainButtonBorderColor,
      },
    });

    fileIdsToDelete.push(...visualFileIdsToDelete);

    const [deleteResponse] = await resolveAll([
      deleteFiles(admin, fileIdsToDelete, {
        deleteFromDb: false,
        deleteFromStorage: true,
      }),
    ]);
    if (deleteResponse.error) throw new Error(deleteResponse.error);

    return prepareSuccessResponse(
      { ...result, visualsRelevantToPreviewChanged },
      "Gamification Campaign Updated Successfully",
    );
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      error.name === PrismaErrorType.ValidationError
    ) {
      return prepareFailedResponse(
        extractPrismaError(error.message),
        "Failed to Update Gamification Campaign",
      );
    }
    return prepareFailedResponse(
      error,
      "Failed to Update Gamification Campaign",
    );
  }
};

const deleteGamificationCampaign = async (
  admin: AdminApiContext,
  shop: string,
  campaignID: number,
): Promise<Response> => {
  const ctx = "gamification-campaign.server.ts > deleteGamificationCampaign";
  try {
    log(ctx, "Deleting gamification campaign", { shop, campaignID });
    const [campaign] = await resolveAll([
      getGamificationCampaignById(shop, campaignID),
    ]);
    if (campaign.error) {
      error(ctx, "Failed to fetch campaign for deletion", {
        shop,
        campaignID,
        error: campaign.error,
      });
      throw new Error(campaign.error);
    }

    const campaignData = campaign.data as IGamificationCampaign & {
      generatedPreviewImageID?: string | null;
    };

    const fileIdsToDelete: string[] = [];

    for (const prize of campaignData.prizes as IPrize[]) {
      if (prize.imageFile?.id) {
        log(ctx, "Marking prize image for deletion", {
          shop,
          campaignID,
          fileId: prize.imageFile.id,
        });
        fileIdsToDelete.push(prize.imageFile.id);
      }
    }

    if (campaignData.backgroundImage?.id) {
      log(ctx, "Marking background image for deletion", {
        shop,
        campaignID,
        fileId: campaignData.backgroundImage.id,
      });
      fileIdsToDelete.push(campaignData.backgroundImage.id);
    }
    if (campaignData.backgroundImageMobile?.id) {
      log(ctx, "Marking background image for deletion", {
        shop,
        campaignID,
        fileId: campaignData.backgroundImageMobile.id,
      });
      fileIdsToDelete.push(campaignData.backgroundImageMobile.id);
    }
    if (campaignData.giftBoxClosedImage?.id) {
      log(ctx, "Marking gift box closed image for deletion", {
        shop,
        campaignID,
        fileId: campaignData.giftBoxClosedImage.id,
      });
      fileIdsToDelete.push(campaignData.giftBoxClosedImage.id);
    }
    if (campaignData.giftBoxOpenImage?.id) {
      log(ctx, "Marking gift box open image for deletion", {
        shop,
        campaignID,
        fileId: campaignData.giftBoxOpenImage.id,
      });
      fileIdsToDelete.push(campaignData.giftBoxOpenImage.id);
    }
    if (campaignData.generatedPreviewImageID) {
      log(ctx, "Marking generated preview image for deletion", {
        shop,
        campaignID,
        fileId: campaignData.generatedPreviewImageID,
      });
      fileIdsToDelete.push(campaignData.generatedPreviewImageID);
    }

    const response = await db.gamificationCampaign.update({
      where: { id: campaignID },
      data: {
        deletedAt: new Date(),
      },
    });

    if (fileIdsToDelete.length > 0) {
      const [deleteResponse] = await resolveAll([
        deleteFiles(admin, fileIdsToDelete, {
          deleteFromDb: false,
          deleteFromStorage: true,
        }),
      ]);
      if (deleteResponse.error) {
        error(ctx, "Failed to delete files", {
          shop,
          campaignID,
          error: deleteResponse.error,
        });
        throw new Error(deleteResponse.error);
      }
    }

    return prepareSuccessResponse(
      response,
      "Gamification Campaign Deleted Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Delete Gamification Campaign",
    );
  }
};

const checkGamificationCampaignExpiryStatus = async (
  shop: string,
  campaignID: number,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
    const campaign = await db.gamificationCampaign.findFirst({
      where: { id: campaignID, shop: shop },
      select: {
        id: true,
        status: true,
        start: true,
        end: true,
        deletedAt: true,
        prizes: true,
        playCount: true,
        gameType: true,
      },
    });
    if (!campaign) throw new HttpError("Invalid Campaign ID", 404);
    const campaignStatus = calculateCampaignStatus(
      campaign?.status as number,
      campaign?.start as unknown as string,
      campaign?.end as unknown as string,
    );
    const expired = campaignStatus === 2 || campaign?.deletedAt != null;
    return prepareSuccessResponse(
      {
        id: campaign.id,
        expired,
        playCount: campaign.playCount,
        gameType: campaign.gameType,
      },
      "Expiry Status of Gamification Campaign Checked Successfully",
    );
  } catch (error: unknown) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Check Expiry Status of Gamification Campaign",
    );
  }
};

export {
  getGamificationCampaigns,
  getGamificationCampaignById,
  getActiveGamificationCampaign,
  createGamificationCampaign,
  updateGamificationCampaign,
  deleteGamificationCampaign,
  checkGamificationCampaignExpiryStatus,
};
