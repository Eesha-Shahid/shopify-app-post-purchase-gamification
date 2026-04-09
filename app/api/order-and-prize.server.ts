import {
  prepareSuccessResponse,
  prepareFailedResponse,
  resolveAll,
  calculateCampaignStatus,
  buildGameLink,
  getStatusText,
  unwrap,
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
  checkGamificationCampaignExpiryStatus,
  generatePrize,
  getActiveGamificationCampaign,
  getOrderByID,
  getPrizeByID,
  getPrizesByCampaignID,
  managePrizeReservationOnAdd,
} from "app/api";
import { OrderAndPrize, Prize, PrizeReservation } from "@prisma/client";
import db from "app/db.server";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import {
  sendCustomPrizeMessage,
  sendDiscountCode,
} from "./resend/resend.server";
import { OrderStatus } from "app/constants/enums";
import { error, log } from "app/utils/logger";
import { getFileUrl } from "app/utils/file";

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
  orderAndPrize: Omit<OrderAndPrize, "id"> & { id: number },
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

    const mappedPrizes: IPrize[] = (campaign?.prizes ?? [])
      .filter((prize) => prize.deletedAt === null)
      .map((prize) => ({
        ...prize,
        products: (prize.products ?? []).map((productID) => Number(productID)),
        message: prize.message ?? undefined,
        winningProbability: {
          mode: prize.winningProbabilityMode,
          value: prize.winningProbabilityValue,
        },
      }));

    let currentPrize = null;
    if (!expired) {
      const [currentPrizeResponse] = await resolveAll([
        generatePrize(
          null,
          shop,
          orderAndPrize.id,
          orderAndPrize.campaignID,
          mappedPrizes as IPrize[],
          campaign?.playCount ?? 0,
        ),
      ]);
      if (currentPrizeResponse.error)
        throw new Error(currentPrizeResponse.error);
      currentPrize = currentPrizeResponse.data;
    }

    return prepareSuccessResponse(
      {
        playCount: campaign?.playCount,
        selectedGame: campaign?.gameType,
        expired,
        prizes: mappedPrizes,
        remainingCredit: orderAndPrize.remainingCredit,
        currentPrize: currentPrize,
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
  const ctx = "api/order-and-prize.server.ts";
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    const orderID = Number(orderAndPrize.id);

    // Step 1: Check If the Campaign has expired
    const campaign = await unwrap<{
      id: number;
      expired: boolean;
      playCount: number;
    }>(
      await checkGamificationCampaignExpiryStatus(
        shop,
        orderAndPrize.campaignID,
      ),
    );
    if (campaign.expired) {
      return prepareSuccessResponse(
        {
          success: false,
          expired: campaign.expired,
        },
        "Gamification Campaign has expired!",
      );
    }

    // Step 2: Fetch Prize Details
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);
    let prize = await unwrap<Prize> (await getPrizeByID(prizeID));

    let success = false;

    const result: {
      success?: boolean;
      prize?: "claimed" | "reserved" | Partial<IPrize>;
      update?:
        | (Omit<OrderAndPrize, "id" | "orderNumber" | "customerID"> & {
            id: number;
            orderNumber: number;
            customerID: number;
          })
        | null;
    } = await db.$transaction(
      async (tx) => {
        let reservationResult: {
          success: boolean;
          prize?: "claimed" | "reserved";
          reservation: PrizeReservation;
        } | null = null;
        // Step 3: Check if the prize is credit-based
        if (prize.winningProbabilityMode === 2) {
          reservationResult = await unwrap<{
            success: boolean;
            prize?: "claimed" | "reserved";
            reservation: PrizeReservation;
          }>(
            await managePrizeReservationOnAdd(
              ctx,
              tx,
              shop,
              prizeID,
              orderID,
              campaign.id,
            ),
          );
        }

        // Either claimed or reserved, fallback to generating a new prize and assigning it to the player
        if (reservationResult && reservationResult.prize) {
          const prizes = await unwrap<IPrize[]>(
            await getPrizesByCampaignID(tx, shop, campaign.id),
          );
          const result = await unwrap<IPrize>(
            await generatePrize(
              tx,
              shop,
              orderID,
              campaign.id,
              prizes,
              campaign.playCount,
            ),
          );
          prize = {
            ...result,
            winningProbabilityMode: result.winningProbability.mode,
            winningProbabilityValue: result.winningProbability.value,
          } as unknown as Prize;
          const addResponse = await unwrap<{
            success: boolean,
            prize: Partial<IPrize> | "claimed" | "reserved",
            order: {
              remainingCredit: number
            }
          }>(
            await addPrizeToOrderAndPrize(
              admin,
              shop,
              orderAndPrize,
              prize.id,
            )
          )
          return addResponse;
        }

        // Increment Playcount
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

        // Decrement Remaining Credit
        const update = await db.orderAndPrize.update({
          where: { id: orderAndPrize.id, shop: shop },
          include: { campaign: { include: { prizes: true } } },
          data: {
            remainingCredit: {
              decrement: 1,
            },
          },
        });

        const updateResponse = {
          ...update,
          id: Number(update.id),
          orderNumber: Number(update.orderNumber),
          customerID: Number(update.customerID),
        };

        let emailSent = null;
        let note = null;
        let cart = null;
        let prizeWinning = null;

        if (prize.type === 4) {
          return { success: true, update: updateResponse };
        }

        if (prize.type === 2) {
          const [addShopifyResponse] = await resolveAll([
            addFreeProductsToOrder(
              admin,
              orderID,
              (prize.products ?? []).map((productID: bigint) =>
                Number(productID),
              ),
            ),
          ]);
          if (addShopifyResponse.error) {
            cart = {
              success,
              error: addShopifyResponse.error,
            };
          } else {
            success = true;
            cart = addShopifyResponse.data;
          }
        } else if (prize.type === 1) {
          const [orderResponse] = await resolveAll([
            getOrderByID(admin, orderID),
          ]);
          if (orderResponse.error) throw new Error(orderResponse.error);
          const order = orderResponse.data as IOrder;
          if (!order) throw new HttpError("Order Not Found", 404);
          if (order.customerEmail) {
            log(ctx, "Sending Discount Code Email", {
              recipent: {
                name: order.customerName,
                email: order.customerEmail,
              },
              prize: {
                discountCode: prize.discountCode!,
                message: prize.message ?? undefined,
              },
            });
            const [emailResponse] = await resolveAll([
              sendDiscountCode({
                recipent: {
                  name: order.customerName,
                  email: order.customerEmail,
                },
                prize: {
                  discountCode: prize.discountCode!,
                  message: prize.message ?? undefined,
                },
              }),
            ]);
            emailSent = emailResponse.error ? false : true;
            success = true;
          }
        }

        const [addResponse] = await resolveAll([
          addPrizeToOrder(Number(orderID), Number(prizeID)),
        ]);
        if (addResponse.error) {
          prizeWinning = {
            success,
            error: addResponse.error,
          };
        } else {
          prizeWinning = addResponse.data.prizeSnapshot;
        }

        if (prize.type === 3) {
          const [orderResponse] = await resolveAll([
            getOrderByID(admin, orderID),
          ]);
          if (orderResponse.error) throw new Error(orderResponse.error);
          const order = orderResponse.data as IOrder;
          if (!order) throw new HttpError("Order Not Found", 404);
          if (order.customerEmail) {
            log(ctx, "Sending Custom Prize Email", {
              recipent: {
                name: order.customerName,
                email: order.customerEmail,
              },
              prize: {
                name: prize.name,
                message: prize.message ?? undefined,
                image: getFileUrl((prize as unknown as IPrize).imageFile),
              },
            });
            const [emailResponse] = await resolveAll([
              sendCustomPrizeMessage({
                recipent: {
                  name: order.customerName,
                  email: order.customerEmail,
                },
                prize: {
                  name: prize.name,
                  message: prize.message ?? undefined,
                  image: getFileUrl((prize as unknown as IPrize).imageFile),
                },
              }),
            ]);
            emailSent = emailResponse.error ? false : true;
          }
          const [addNoteResponse] = await resolveAll([
            addPrizeNoteToOrder(admin, shop, orderID),
          ]);
          if (addNoteResponse.error) {
            note = {
              success,
              error: addNoteResponse.error,
            };
          } else {
            success = true;
            note = addNoteResponse.data;
          }
        }

        // For credit-based prizes, return result
        if (reservationResult && reservationResult.success) {
          return { ...reservationResult, update: updateResponse };
        }

        log(
          ctx,
          "Prize Fulfillment Successful",
          Object.fromEntries(
            Object.entries({
              emailSent,
              note,
              cart,
              prizeWinning,
            }).filter(([, value]) => value !== null),
          ),
        );
        return { success, update: updateResponse };
      },
      {
        timeout: 120000, // ✅ 60 seconds (1 minute)
      },
    );

    return prepareSuccessResponse(
      {
        success: result.success,
        prize: result.success
          ? {
              id: prize.id,
              type: prize.type,
              name: prize.name,
              discountCode: prize.discountCode,
              message: prize.message,
              products: (prize.products ?? []).map((productID: bigint) =>
                Number(productID),
              ),
            }
          : result.prize,
        order: {
          remainingCredit: result.update ? result.update.remainingCredit : 0,
        },
      },
      "Prize Added to Order and Prize Successfully",
    );
  } catch (err) {
    const errMsg = "Failed to Add Prize to Order And Prize";
    if (
      err instanceof Error &&
      err.message.includes("Transaction already closed")
    ) {
      error(ctx, "Transaction Timeout", err.message);

      return prepareFailedResponse(
        "Transaction timeout - operation took too long",
        err.message,
        500,
      );
    } else if (err instanceof HttpError) {
      error(
        ctx,
        errMsg,
        `${err.message} ${err.status} ${getStatusText(err.status)}`,
      );
      return prepareFailedResponse(err.message, null, err.status);
    }
    error(ctx, errMsg, `${err} ${500} ${getStatusText(500)}`);
    return prepareFailedResponse(err, errMsg);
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
        remainingCredit = Math.max(Math.floor(netAmount / creditPerAmount), 0);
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
