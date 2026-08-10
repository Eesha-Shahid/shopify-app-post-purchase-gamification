import { HttpError } from "app/utils/error";
import db from "../db.server";
import { randomUUID } from "crypto";

import { prepareFailedResponse, prepareSuccessResponse } from "app/utils";
import { GamePlayStatus } from "@prisma/client";

const getGameSession = async (sessionID: string | null): Promise<Response> => {
  try {
    if (!sessionID) throw new HttpError("Missing Session ID", 400);

    const session = await db.gameSession.findUnique({
      where: { sessionID },
    });

    if (!session) throw new HttpError("Game Session Not Found", 404);

    return prepareSuccessResponse(
      {
        sessionID: session.sessionID,
        status: session.status,
      },
      "Game Session Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Game Session");
  }
};

const createGameSession = async (
  orderAndPrizeID: number,
): Promise<Response> => {
  try {
    const session = await db.gameSession.create({
      data: {
        sessionID: randomUUID(),
        orderAndPrizeID,
      },
    });
    return prepareSuccessResponse(
      {
        id: session.id,
        sessionID: session.sessionID,
        status: session.status,
      },
      "Game Session Created Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create Game Session");
  }
};

const getTotalGamePlays = async(shop: string, startDate: string, endDate: string) => {
  try {
    const orders = await db.orderAndPrize.findMany({
      where: {
        shop,
      },
    });
    const orderIDs = orders.map((order) => order.id);
    
    const totalGamePlays = await db.gameSession.count({
      where: {
        orderAndPrizeID: {
          in: orderIDs,
        },
        status: GamePlayStatus.COMPLETED,
        completedAt: {
          gte: new Date(`${startDate}T00:00:00Z`),
          lte: new Date(`${endDate}T23:59:59Z`),
        },
      },
    });

    return prepareSuccessResponse(
      totalGamePlays,
      "Total Game Plays Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to get total game plays");
  }
}

export { getGameSession, createGameSession, getTotalGamePlays };
