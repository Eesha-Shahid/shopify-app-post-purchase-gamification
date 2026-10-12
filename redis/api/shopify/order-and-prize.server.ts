import { getActiveGamificationCampaign } from "redis/api";
import { IGamificationCampaign, IOrder, IPrize } from "app/definitions/types";
import { prepareFailedResponse, prepareSuccessResponse } from "app/utils";
import { HttpError } from "app/utils/error";
import { resolveAll } from "redis/utils";
import db from "app/db.server";
import { log } from "app/utils/logger";
import { calculateScopedSpentAmount } from "redis/utils/scoped-credit";

const getOrderAndPrizeByID = async (
  shop: string,
  orderID: number,
): Promise<Response> => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);
    const data = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop: shop },
      include: { campaign: true, sessions: { include: { prize: true } } },
    });
    if (!data) throw new HttpError("Order And Prize Not Found", 404);

    const response = {
      ...data,
      id: Number(data.id),
      orderNumber: Number(data.orderNumber),
      customerID: Number(data.customerID),
      gameType: data.campaign?.gameType,
      prizes: data.sessions.map(
        (prize: Partial<IPrize> & { orderAndPrizeID: bigint }) => ({
          ...prize,
          orderAndPrizeID: Number(prize.orderAndPrizeID),
          products: (
            (prize as unknown as { products: bigint[] }).products ?? []
          ).map((productID: bigint) => Number(productID)),
        }),
      ),
    };

    return prepareSuccessResponse(
      response,
      "Order And Prizes Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Order And Prizes");
  }
};


const createOrderAndPrize = async (
  shop: string,
  order: Omit<
    IOrder,
    | "customerName"
    | "customerEmail"
    | "customerPhone"
    | "refundAmount"
    | "netAmount"
    | "remainingCredit"
    | "gameLink"
  >,
): Promise<Response> => {
  try {
    const [campaign] = await resolveAll([getActiveGamificationCampaign(shop)]);
    if (campaign.error) throw new Error(campaign.error);
    else if (!campaign.data) {
      return prepareSuccessResponse(null, "No Active Campaign Currently");
    }

    const orderAndPrizeResponse = await getOrderAndPrizeByID(shop, order.id);
    const orderAndPrizeResult = await orderAndPrizeResponse.json();
    if (orderAndPrizeResult.error && orderAndPrizeResponse.status !== 404)
      throw new Error(orderAndPrizeResult.error);

    const campaignData = campaign.data as IGamificationCampaign;
    const scopedResources = campaignData.scopedResources as
      | { type: "COLLECTION" | "PRODUCT"; id: string; title: string }[]
      | null;

    const spentAmount =
      scopedResources && scopedResources.length > 0
        ? calculateScopedSpentAmount(order.lineItems, scopedResources)
        : Number(order.spentAmount);

    const credit = Math.floor(spentAmount / campaignData.creditPerAmount!);

    if (orderAndPrizeResult.data) {
      return prepareSuccessResponse(
        {
          alreadyExisted: true,
          remainingCredit: orderAndPrizeResult.data.remainingCredit,
          usageChargeId: orderAndPrizeResult.data.usageChargeId ?? null,
        },
        "Order And Prize Already Exists",
      );
    }      
    else if (credit <= 0)
      throw new HttpError("Credit Not Sufficient Enough To Store", 422);

    const orderAndPrize = await db.orderAndPrize.create({
      data: {
        id: order.id,
        shop: shop,
        orderNumber: order.orderNumber,
        customerID: order.customerID,
        gameToken: order.gameToken,
        hmac: order.hmac,
        originalCredit: credit,
        remainingCredit: credit,
        creditUsage: 0,
        campaign: {
          connect: { id: (campaign.data as IGamificationCampaign).id },
        },
      },
    });
    return prepareSuccessResponse(
      {
        remainingCredit: orderAndPrize.remainingCredit,
      },
      "Order And Prize Created Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create Order And Prize");
  }
};

export { createOrderAndPrize }