import { extractPrismaError, prepareFailedResponse, prepareSuccessResponse, resolveAll } from "app/utils"
import db from './db.server';
import { CustomFile, IGamificationCampaign, IPrize } from "app/definitions/types";
import { deleteFiles, uploadFile } from "../api";
import { FileUploadType, PrismaErrorType } from "app/constants/enums";
import { HttpError } from "app/utils/error";

const getGamificationCampaigns = async(): Promise<Response> => {
  try {
    const data = await db.gamificationCampaign.findMany({ orderBy: { createdAt: 'desc' } });
    return prepareSuccessResponse(data, "Gamification Campaigns Fetched Successfully")
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Gamification Campaigns")
  }
}

const getGamificationCampaignById = async(campaignID: number): Promise<Response> => {
  try {
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400)
    const campaign = await db.gamificationCampaign.findUnique({
      where: { id: campaignID },
      include: {
        prizes: {
          include: {
            imageFile: true
          }
        }
      }
    })

    const data = {
      ...campaign,
      prizes: campaign?.prizes.map(prize => ({
        ...prize,
        products: (prize.products ?? []).map(productID => Number(productID)),
        winningProbability: {
          mode: prize.winningProbabilityMode,
          value: prize.winningProbabilityValue
        },
      }))
    }

    return prepareSuccessResponse(data, "Gamification Campaign Fetched Successfully")
  } catch (error) { 
    return prepareFailedResponse(error, "Failed to Fetch Gamification Campaign")
  }
}

const createGamificationCampaign = async(
  request: Request, 
  campaign: Omit<IGamificationCampaign, 'id' | 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'prizes'> & {
    prizes: (Omit<IPrize, 'winningProbability'> & { 
      winningProbabilityMode: number; winningProbabilityValue: number 
    })[]
  }
): Promise<Response> => {
  try {    
    const processedPrizes = await Promise.all(
      campaign.prizes.map(async (prize) => {
        let uploadedImg: { id: string; url: string; } | null = null;

        if (prize.imageFile?.url) {
          const [imgResponse] = await resolveAll([
            uploadFile(
              request,
              (prize.imageFile as CustomFile).url as File,
              "Image File",
              FileUploadType.Image
            ),
          ]);

          if (imgResponse.error) {
            throw new Error(imgResponse.error);
          }
          uploadedImg = imgResponse.data;
        }

        return {
          ...prize,
          imageFile: uploadedImg
            ? { connect: uploadedImg }
            : undefined
        };
      })
    );

    const result = await db.gamificationCampaign.create({
      data: {
        name: campaign.name,
        start: campaign.start as string,
        end: campaign.end as string | null,
        gameType: campaign.gameType,
        status: campaign.status,
        gameCredit: campaign.gameCredit as number,
        prizes: { create: processedPrizes }
      }
    })

    return prepareSuccessResponse(result, "Gamification Campaign Created Successfully")
  } catch (error: any) {
    if (error.name === PrismaErrorType.ValidationError) {
      return prepareFailedResponse(extractPrismaError(error.message), "Failed to Create Gamification Campaign")
    }
    return prepareFailedResponse(error, "Failed to Create Gamification Campaign")
  }
}

const updateGamificationCampaign = async(
  request: Request, 
  campaign: Omit<IGamificationCampaign, 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'prizes'> & {
    prizes: (Omit<IPrize, 'winningProbability'> & { 
      winningProbabilityMode: number; winningProbabilityValue: number 
    })[]
  }
): Promise<Response> => {
  try {
    const [ existingCampaign ] = await resolveAll([ getGamificationCampaignById(campaign.id) ])
    if (existingCampaign.error) throw new Error(existingCampaign.error)

    const updatedIds = new Set((campaign.prizes as unknown as IPrize[]).
      filter((prize) => prize.id).
      map((prize) => prize.id!),
    );
    const previousIds = new Set((existingCampaign.data.prizes as IPrize[]).map((prize) => prize.id));
    const fileIdsToDelete: string[] = [];

    const processedPrizes = await Promise.all(
      campaign.prizes.map(async (prize) => {
        let uploadedImg: { id: string; url: string; } | null = null;

        if (prize.imageFile?.url instanceof File) {
          const [imgResponse] = await resolveAll([
            uploadFile(
              request,
              (prize.imageFile as CustomFile).url as File,
              "Image File",
              FileUploadType.Image
            ),
          ]);

          if (imgResponse.error) {
            throw new Error(imgResponse.error);
          }
          uploadedImg = imgResponse.data;
          fileIdsToDelete.push(prize.imageFile.id as string)
        }

        return {
          ...prize,
          imageFileId: uploadedImg?.id ?? prize.imageFile?.id ?? null,
        };
      })
    );

    const toCreate = processedPrizes
      .filter((prize) => !prize.id || !previousIds.has(prize.id))
      .map(({ id, imageFileId, ...rest }) => ({
        ...rest,
        imageFile: imageFileId
          ? { connect: { id: imageFileId } }
          : undefined,
      }));

    const toUpdate = processedPrizes
      .filter((prize) => prize.id && previousIds.has(prize.id))
      .map((prize) => {
        const { id, imageFileId, ...rest } = prize;
        return {
          where: { id: id! },
          data: {
            ...rest,
            imageFile: imageFileId
              ? { connect: { id: imageFileId } }
              : { disconnect: true },
          },
        };
      });

    const toDelete = (existingCampaign.data.prizes as IPrize[])
    .filter((prize) => !updatedIds.has(prize.id))
    .map((prize) => {
      if (prize.imageFile?.id) fileIdsToDelete.push(prize.imageFile.id);
      return { id: prize.id! };
    });

    const result = await db.gamificationCampaign.update({
      where: { id: campaign.id },
      data: {
        name: campaign.name,
        start: campaign.start as string,
        end: campaign.end as string | null,
        gameType: campaign.gameType,
        status: campaign.status,
        gameCredit: campaign.gameCredit as number,
        prizes: {
          delete: toDelete,
          create: toCreate,
          update: toUpdate
        }
      }
    })

    const [ deleteResponse ] = await resolveAll([
      deleteFiles(request, fileIdsToDelete, {
        deleteFromDb: false,
        deleteFromStorage: true,
      })
    ]);
    if (deleteResponse.error) throw new Error(deleteResponse.error)

    return prepareSuccessResponse(result, "Gamification Campaign Updated Successfully")
  } catch (error: any) {
    if (error.name === PrismaErrorType.ValidationError) {
      return prepareFailedResponse(extractPrismaError(error.message), "Failed to Update Gamification Campaign")
    }
    return prepareFailedResponse(error, "Failed to Update Gamification Campaign")
  }
}

const deleteGamificationCampaign = async(request: Request, campaignID: number): Promise<Response> => {
  try {
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400)
    
    const [ campaign ] = await resolveAll([ getGamificationCampaignById(campaignID) ])
    if (campaign.error) throw new Error(campaign.error)
    
    const fileIdsToDelete: string[] = [];
    for (const prize of campaign.data.prizes as IPrize[]) {
      if (prize.imageFile?.id) fileIdsToDelete.push(prize.imageFile.id);
    }

    const response = await db.gamificationCampaign.delete({ where: { id: campaignID } })

    const [deleteResponse] =  await resolveAll([ deleteFiles(request, fileIdsToDelete) ]);
    if (deleteResponse.error) throw new Error(deleteResponse.error)
    
    return prepareSuccessResponse(response, "Gamification Campaign Deleted Successfully")
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Delete Gamification Campaign")
  }
}

export {
  getGamificationCampaigns,
  getGamificationCampaignById,
  createGamificationCampaign,
  updateGamificationCampaign,
  deleteGamificationCampaign
}