import { HttpError } from "app/utils/error";
import { getActiveGamificationCampaign, getOrderByID } from "app/api";
import db from "app/api/db.server";
import {
  prepareSuccessResponse,
  prepareFailedResponse,
  resolveAll,
} from "app/utils";
import {
  IGamificationCampaign,
  IOrder,
  IOrderAndPrize,
} from "app/definitions/types";

const getOrdersAndPrizesByCampaignID = async (
  request: Request,
  campaignID: number,
): Promise<Response> => {
  try {
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
    const ordersAndPrizes = await db.orderAndPrize.findMany({
      where: { campaignID: campaignID },
      include: { prizes: true },
    });

    const data = await Promise.all(
      ordersAndPrizes.map(async (orderAndPrize) => {
        const [order] = await resolveAll([
          getOrderByID(request, Number(orderAndPrize.orderID)),
        ]);
        if (order.error) throw new Error(order.error)
        return {
          ...orderAndPrize,
          orderID: Number(orderAndPrize.orderID),
          order: order.data,
          prizes: orderAndPrize.prizes.map((prize) => prize.name),
        } as Omit<IOrderAndPrize, "campaign">;
      }),
    );

    return prepareSuccessResponse(
      data,
      "Orders And Prizes Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Orders And Prizes");
  }
};

const createOrderAndPrize = async (
  shop: string,
  order: Pick<IOrder, "id" | "amountSpent"> & { link: string },
): Promise<Response> => {
  try {
    const [campaign] = await resolveAll([getActiveGamificationCampaign(shop)]);
    if (campaign.error) throw new Error(campaign.error);
    else if (!campaign.data) {
      return prepareSuccessResponse(null, "No Active Campaign Currently");
    }

    const data = await db.orderAndPrize.create({
      data: {
        orderID: order.id,
        link: order.link,
        remainingCredit: Math.floor(
          Number(order.amountSpent) / (campaign.data as IGamificationCampaign).creditPerAmount!,
        ),
        campaign: {
          connect: { id: (campaign.data as IGamificationCampaign).id },
        },
        prizes: { connect: [] },
      },
    });
    return prepareSuccessResponse(null, "Order And Prize Created Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Create Order And Prize");
  }
};

const updateOrderAndPrize = async (
  orderID: number,
  credit: number,
  prizes: number[],
): Promise<Response> => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const data = await db.orderAndPrize.update({
      where: { id: orderID },
      data: {
        remainingCredit: {
          increment: credit
        },
        prizes: {
          connect: prizes.map((prizeId) => ({ id: prizeId })),
        },
      },
    });
    return prepareSuccessResponse(
      data,
      "Prize Added to Order and Prize Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Add Prize to Order And Prize",
    );
  }
};

export {
  getOrdersAndPrizesByCampaignID,
  createOrderAndPrize,
  updateOrderAndPrize,
};
