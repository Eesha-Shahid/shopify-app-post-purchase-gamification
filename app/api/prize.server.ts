import {
  prepareSuccessResponse,
  prepareFailedResponse,
} from "app/utils";
import { HttpError } from "app/utils/error";
import db from "app/db.server";
import { IPrize } from "app/definitions/types";

const getPrizesByCampaignID = async (
  shop: string,
  campaignID: number,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
    const result = await db.prize.findMany({
      where: { campaignID: campaignID, deletedAt: null },
      include: { imageFile: true },
    });
    const prizes: IPrize[] = (result ?? []).map((prize) => ({
      ...prize,
      products: (prize.products ?? []).map((productID) => Number(productID)),
      message: prize.message ?? undefined,
      winningProbability: {
        mode: prize.winningProbabilityMode,
        value: prize.winningProbabilityValue,
      },
    }));
    return prepareSuccessResponse(
      prizes,
      "Prizes Fetched By Campaign ID Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetch Prizes By Campaign ID",
    );
  }
};

const getPrizeByID = async (prizeID: number): Promise<Response> => {
  try {
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);

    const data = await db.prize.findUnique({
      where: { id: prizeID },
      include: { imageFile: true },
    });

    if (!data) throw new HttpError("Invalid Prize ID", 404);

    return prepareSuccessResponse(
      {
        ...data,
        products: data.products.map((productID) => Number(productID)),
      },
      "Prize Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetched Prize");
  }
};

export {
  getPrizeByID,
  getPrizesByCampaignID,
};
