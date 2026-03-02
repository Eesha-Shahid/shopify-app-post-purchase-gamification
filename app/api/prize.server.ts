import { prepareSuccessResponse, prepareFailedResponse } from "app/utils";
import { HttpError } from "app/utils/error";
import db from "app/db.server";

const addPrizeToOrder = async (orderID: number, prizeID: number) => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);

    // Fetch the current prize data
    const prize = await db.prize.findUnique({
      where: { id: prizeID },
      select: {
        id: true,
        name: true,
        message: true,
        type: true,
        imageFileID: true,
      },
    });

    if (!prize) throw new HttpError("Prize not found", 404);

    // Create the PrizeWinning record with snapshot
    const data = await db.prizeWinning.create({
      data: {
        orderAndPrizeID: orderID,
        prizeID: prizeID,
        prizeSnapshot: {
          name: prize.name,
          message: prize.message,
          type: prize.type,
          imageFileID: prize.imageFileID,
        },
      },
    });

    return prepareSuccessResponse(data, "Prize Added Successfully");
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Add Prize");
  }
};

const getPrizeByID = async(prizeID: number): Promise<Response> => {
  try {
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);

    const data = await db.prize.findUnique({
      where: { id: prizeID }
    })

    if (!data) throw new HttpError("Invalid Order ID", 404);

    return prepareSuccessResponse({
        ...data,
        products: data.products.map(productID => Number(productID)),
      },
      "Prize Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetched Prize",
    );
  }
}

export {
  getPrizeByID,
  addPrizeToOrder
}