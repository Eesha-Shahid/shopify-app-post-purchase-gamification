import {
  prepareSuccessResponse,
  prepareFailedResponse,
  resolveAll,
  calculateCampaignStatus,
  buildGameLink,
} from "app/utils";
import {
  IGamificationCampaign,
  IOrder,
  IOrderAndPrize,
  IPrize,
  PrizeSnapshot,
} from "app/definitions/types";
import { HttpError } from "app/utils/error";
import {
  addFreeProductsToOrder,
  addPrizeNoteToOrder,
  addPrizeToOrder,
  getActiveGamificationCampaign,
  getOrderByID,
  getPrizeByID,
} from "app/api";
import { OrderAndPrize, Prize } from "@prisma/client";
import db from "app/db.server";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { sendDiscountCode } from "./resend/resend.server";
import { OrderStatus } from "app/constants/enums";

const getOrdersAndPrizes = async (
  shop: string,
  startDate?: string,
  endDate?: string,
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    const where: {
      shop: string;
      createdAt: {
        gte?: Date | undefined;
        lte?: Date | undefined;
      };
    } = { shop, createdAt: {} };

    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(`${startDate}T00:00:00Z`),
        lte: new Date(`${endDate}T23:59:59Z`),
      };
    } else if (startDate) {
      where.createdAt = { gte: new Date(`${startDate}T00:00:00Z`) };
    } else if (endDate) {
      where.createdAt = { lte: new Date(`${endDate}T23:59:59Z`) };
    }

    const data = await db.orderAndPrize.findMany({
      where,
    });

    const orderAndPrizes = data.map((item) => ({
      ...item,
      id: Number(item.id),
      orderNumber: Number(item.orderNumber),
      customerID: Number(item.customerID),
    }));
    return prepareSuccessResponse(
      orderAndPrizes,
      "Orders And Prizes Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Orders And Prizes");
  }
};

const getOrdersAndPrizesByCampaignID = async (
  admin: AdminApiContext,
  shop: string,
  campaignID: number,
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
    const ordersAndPrizes = await db.orderAndPrize.findMany({
      where: { campaignID: campaignID, shop: shop },
      include: { prizes: { include: { prize: true } } },
    });

    const data = await Promise.all(
      ordersAndPrizes.map(async (orderAndPrize) => {
        const [response] = await resolveAll([
          getOrderByID(admin, Number(orderAndPrize.id)),
        ]);
        if (response.error) throw new Error(response.error);
        const order = response.data as IOrder;
        return {
          ...orderAndPrize,
          id: Number(orderAndPrize.id),
          orderNumber: Number(orderAndPrize.orderNumber),
          customerID: Number(orderAndPrize.customerID),
          order: {
            spentAmount: order.spentAmount,
            refundAmount: order.refundAmount,
            customerName: order.customerName,
          },
          gameLink:
            orderAndPrize.gameToken && orderAndPrize.hmac
              ? buildGameLink(shop, orderAndPrize.gameToken, orderAndPrize.hmac)
              : null,
          prizes: orderAndPrize.prizes.map((item) => {
            const snapshot = item.prizeSnapshot as unknown as
              | PrizeSnapshot
              | undefined;
            return snapshot ? snapshot.name : item.prize.name;
          }),
        } as unknown as Omit<IOrderAndPrize, "campaign">;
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

const getOrderAndPrizeByID = async (
  shop: string,
  orderID: number,
): Promise<Response> => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);
    const data = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop: shop },
      include: { campaign: true, prizes: { include: { prize: true } } },
    });
    if (!data) throw new HttpError("Order And Prize Not Found", 404);

    const response = {
      ...data,
      id: Number(data.id),
      orderNumber: Number(data.orderNumber),
      customerID: Number(data.customerID),
      gameType: data.campaign?.gameType,
      prizes: data.prizes.map(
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

const getOrderAndPrizeByToken = async (shop: string, token: string) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!token) throw new HttpError("Missing Token", 400);

    const data = await db.orderAndPrize.findUnique({
      where: { gameToken: token, shop: shop },
      include: {
        campaign: {
          include: {
            prizes: {
              where: { deletedAt: null },
              include: {
                imageFile: true,
              },
            },
          },
        },
      },
    });

    if (!data) throw new HttpError("Order And Prize Not Found", 404);

    const expired =
      data.campaign?.status === 2 || data.campaign?.deletedAt != null;

    return prepareSuccessResponse(
      {
        id: Number(data?.id),
        campaignID: data.campaignID,
        creditPerAmount: data.campaign?.creditPerAmount,
        selectedGame: data.campaign?.gameType,
        playCount: data.campaign?.playCount,
        prizes: data.campaign?.prizes.map((prize) => ({
          ...prize,
          products: (prize.products ?? []).map((productID) =>
            Number(productID),
          ),
          winningProbability: {
            mode: prize.winningProbabilityMode,
            value: prize.winningProbabilityValue,
          },
        })),
        remainingCredit: data.remainingCredit,
        expired,
      },
      "Order And Prizes Fetched By Token Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetch Order And Prizes By Token",
    );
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

    const credit = Math.floor(
      Number(order.spentAmount) /
        (campaign.data as IGamificationCampaign).creditPerAmount!,
    );

    if (orderAndPrizeResult.data)
      throw new HttpError("Order And Prize Already Exists", 409);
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
        remainingCredit: credit,
        campaign: {
          connect: { id: (campaign.data as IGamificationCampaign).id },
        },
        prizes: { connect: [] },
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

const startGameSession = async (
  shop: string,
  orderAndPrize: OrderAndPrize,
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const campaign = await db.gamificationCampaign.findFirst({
      where: { id: orderAndPrize.campaignID, shop: shop },
      include: { prizes: { include: { imageFile: true } } },
    });
    const campaignStatus = calculateCampaignStatus(
      campaign?.status as number,
      campaign?.start as unknown as string,
      campaign?.end as unknown as string,
    );
    const expired = campaignStatus === 2 || campaign?.deletedAt != null;

    return prepareSuccessResponse(
      {
        playCount: campaign?.playCount,
        selectedGame: campaign?.gameType,
        expired,
        prizes: campaign?.prizes.map((prize) => ({
          ...prize,
          products: (prize.products ?? []).map((productID) =>
            Number(productID),
          ),
          winningProbability: {
            mode: prize.winningProbabilityMode,
            value: prize.winningProbabilityValue,
          },
        })),
        remainingCredit: orderAndPrize.remainingCredit,
      },
      "Game Session Started Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Start Game Session");
  }
};

const addPrizeToOrderAndPrize = async (
  admin: AdminApiContext,
  shop: string,
  orderAndPrize: OrderAndPrize,
  prizeID: number,
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);

    const orderID = Number(orderAndPrize.id);

    const [prizeResponse] = await resolveAll([getPrizeByID(prizeID)]);
    if (prizeResponse.error) throw new Error(prizeResponse.error);

    const campaign = await db.gamificationCampaign.findFirst({
      where: { id: orderAndPrize.campaignID, shop: shop },
      include: { prizes: true },
    });
    const campaignStatus = calculateCampaignStatus(
      campaign?.status as number,
      campaign?.start as unknown as string,
      campaign?.end as unknown as string,
    );
    const expired = campaignStatus === 2 || campaign?.deletedAt != null;

    const prize = prizeResponse.data as Prize;

    if (expired) {
      return prepareSuccessResponse(
        {
          success: false,
          expired,
        },
        "Gamification Campaign has expired!",
      );
    }

    let updatedOrder = null;
    if (!expired) {
      await db.gamificationCampaign.update({
        where: { id: campaign?.id },
        data: {
          playCount: {
            increment: 1,
          },
        },
      });

      if (orderAndPrize.remainingCredit <= 0) {
        throw new HttpError("Credit Not Sufficient Enough To Deduct", 422);
      }

      updatedOrder = await db.orderAndPrize.update({
        where: { id: orderAndPrize.id, shop: shop },
        include: { campaign: { include: { prizes: true } } },
        data: {
          remainingCredit: {
            decrement: 1,
          },
        },
      });
    }

    if (prize.type === 4) {
      return prepareSuccessResponse(
        null,
        "Empty Prize Not Added to Order and Prize",
      );
    }

    if (prize.type === 1) {
      const [orderResponse] = await resolveAll([getOrderByID(admin, orderID)]);
      if (orderResponse.error) throw new Error(orderResponse.error);
      const order = orderResponse.data as IOrder;
      if (!order) throw new HttpError("Order Not Found", 404);
      if (order.customerEmail) {
        await sendDiscountCode({
          email: order.customerEmail,
          discountCode: prize.discountCode!,
        });
      }
    } else if (prize.type === 2) {
      const [addShopifyResponse] = await resolveAll([
        addFreeProductsToOrder(
          admin,
          orderID,
          (prize.products ?? []).map((productID: bigint) => Number(productID)),
        ),
      ]);
      if (addShopifyResponse.error) throw new Error(addShopifyResponse.error);
    }
    await addPrizeToOrder(orderID, prizeID);

    if (prize.type === 3) {
      const [addNoteResponse] = await resolveAll([
        addPrizeNoteToOrder(admin, shop, orderID),
      ]);
      if (addNoteResponse.error) throw new Error(addNoteResponse.error);
    }

    return prepareSuccessResponse(
      {
        success: true,
        prize: {
          id: prize.id,
          type: prize.type,
          name: prize.name,
          discountCode: prize.discountCode,
          message: prize.message,
          products: (prize.products ?? []).map((productID: bigint) =>
            Number(productID),
          ),
        },
        order: {
          remainingCredit: updatedOrder?.remainingCredit
        }
      },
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

const updateOrderStatus = async (
  admin: AdminApiContext,
  shop: string,
  orderID: number,
  status: OrderStatus.Refunded | OrderStatus.Cancelled,
  refundAmount?: number,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const orderAndPrize = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop },
      include: { campaign: true },
    });

    if (!orderAndPrize) throw new HttpError("Order Not Found", 404);

    if (
      status === OrderStatus.Refunded &&
      orderAndPrize.status === OrderStatus.Cancelled
    ) {
      return prepareSuccessResponse(
        {
          remainingCredit: orderAndPrize.remainingCredit,
          status: orderAndPrize.status,
        },
        "Order is already cancelled, refund not applied",
      );
    }

    let remainingCredit = 0;
    let newStatus = status as OrderStatus;

    if (status === OrderStatus.Refunded && refundAmount) {
      const [response] = await resolveAll([
        getOrderByID(admin, Number(orderAndPrize.id)),
      ]);

      if (response.error) throw new Error(response.error);

      const { refundAmount, spentAmount, netAmount } = response.data as IOrder;
      if (orderAndPrize.campaign && refundAmount < spentAmount) {
        newStatus = OrderStatus.PartiallyRefunded;
        const creditPerAmount = orderAndPrize.campaign.creditPerAmount;
        remainingCredit = Math.max(
          Math.floor(netAmount / creditPerAmount),
          0,
        );
      }
    }

    const updatedOrder = await db.orderAndPrize.update({
      where: { id: orderID, shop },
      data: { remainingCredit, status: newStatus },
    });

    const message =
      status === OrderStatus.Cancelled
        ? "cancelled"
        : newStatus === OrderStatus.PartiallyRefunded
          ? "partially refunded"
          : "refunded";

    return prepareSuccessResponse(
      {
        remainingCredit: updatedOrder.remainingCredit,
        status: updatedOrder.status,
      },
      `Order ${message} successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to update order status");
  }
};

export {
  getOrdersAndPrizes,
  getOrdersAndPrizesByCampaignID,
  getOrderAndPrizeByID,
  getOrderAndPrizeByToken,
  startGameSession,
  createOrderAndPrize,
  addPrizeToOrderAndPrize,
  updateOrderStatus,
};
