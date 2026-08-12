import { IGamificationCampaign, IPrize } from "app/definitions/types";
import { calculateCampaignStatus, prepareSuccessResponse, prepareFailedResponse, resolveAll } from "app/utils";
import { HttpError } from "app/utils/error";
import db from "app/db.server";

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

export { getGamificationCampaigns, getActiveGamificationCampaign }