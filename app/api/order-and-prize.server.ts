import db from "app/db.server";
import { HttpError } from "app/utils/error";
import { getFileUrl } from "app/utils/file";
import { error, log } from "app/utils/logger";
import { OrderStatus } from "app/constants/enums";
import { OrderAndPrize, Prize, PrizeReservation } from "@prisma/client";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import {
  unwrap,
  resolveAll,
  buildGameLink,
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  calculateCampaignStatus,
} from "app/utils";
import {
  IOrder,
  IPrize,
  PrizeSnapshot,
  IOrderAndPrize,
  IGamificationCampaign,
  ShopContext,
} from "app/definitions/types";
import {
  getOrderByID,
  getPrizeByID,
  generatePrize,
  addPrizeToOrder,
  getPrizesByCampaignID,
  managePrizeReservationOnAdd,
  getActiveGamificationCampaign,
  checkGamificationCampaignExpiryStatus,
} from "app/api";
import { emailQueue, cartQueue, noteQueue } from "redis/queue";
import { CartJobData, EmailJobData, NoteJobData } from "redis/types";
import { SHOP_SHOW } from "./shopify/query";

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
        originalCredit: credit,
        remainingCredit: credit,
        creditUsage: 0,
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

const measure = async <T>(label: string, fn: () => Promise<T>): Promise<T> => {
  const start = Date.now();
  try {
    const result = await fn();
    console.log(`[PERF] ${label}: ${Date.now() - start}ms`);
    return result;
  } catch (err) {
    console.log(`[PERF] ${label} FAILED after ${Date.now() - start}ms`);
    throw err;
  }
};

const addPrizeToOrderAndPrize = async (
  admin: AdminApiContext,
  context: Omit<ShopContext, "accessToken"> & {
    accessToken: string | undefined;
  },
  orderAndPrize: IOrderAndPrize & { campaignID: number },
  prizeID: number,
  gameType: number,
): Promise<Response> => {
  const ctx = "api/order-and-prize.server.ts";
  try {
    if (!context.shop || !context.accessToken)
      throw new HttpError("Unauthorized Access", 401);
    const orderID = Number(orderAndPrize.id);

    // Step 1: Check campaign expiry
    const campaign = await unwrap<{
      id: number;
      expired: boolean;
      playCount: number;
      gameType: number;
    }>(
      await checkGamificationCampaignExpiryStatus(
        context.shop,
        orderAndPrize.campaignID,
      ),
    );

    if (campaign.expired) {
      return prepareSuccessResponse(
        { success: false, expired: campaign.expired },
        "Gamification Campaign has expired!",
      );
    } else if (gameType && gameType !== campaign.gameType) {
      return prepareSuccessResponse(
        {
          success: false,
          invalid: true,
          campaign: { gameType: campaign.gameType },
        },
        "Invalid Game Type",
      );
    }

    console.log({ remainingCredit: orderAndPrize.remainingCredit });

    if (orderAndPrize.remainingCredit <= 0)
      throw new HttpError("Credit Not Sufficient Enough To Deduct", 422);

    // Step 2: Fetch prize details
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);
    let prize = await unwrap<Prize>(await getPrizeByID(prizeID));

    // Step 3: If credit-based, validate/claim reservation first
    if (prize.winningProbabilityMode === 2) {
      const reservationResult = await unwrap<{
        success: boolean;
        prize?: "claimed" | "reserved";
        error?: number;
        reservation: PrizeReservation;
      }>(
        await managePrizeReservationOnAdd(
          ctx,
          context.shop,
          prizeID,
          orderID,
          campaign.id,
        ),
      );

      // Reservation was already claimed or held by another — generate new prize
      // Invalid prize ID — generate new prize
      // Credit Count Mismatch — generate new prize
      if (
        reservationResult.prize ||
        reservationResult.error === 404 ||
        reservationResult.error === 400
      ) {
        const prizes = await unwrap<IPrize[]>(
          await getPrizesByCampaignID(context.shop, campaign.id),
        );

        // generatePrize has its own Redis lock — safe to call outside tx
        const result = await unwrap<IPrize>(
          await generatePrize(
            context.shop,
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

        // Recurse with the new prize
        return addPrizeToOrderAndPrize(
          admin,
          context,
          orderAndPrize,
          prize.id,
          campaign.gameType,
        );
      }
    }

    // Step 4: Probability based prize — just increment playcount and decrement credit
    if (prize.winningProbabilityMode === 1) {
      const prizeFullfilment = await measure("Prize Fulfilment", async () =>
        unwrap<{ success: boolean }>(
          await handlePrizeFullfilment(
            ctx,
            { shop: context.shop!, accessToken: context.accessToken! },
            orderID,
            prize,
          ),
        ),
      );

      if (!prizeFullfilment.success) {
        return prepareSuccessResponse(
          {
            success: false,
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
              remainingCredit: orderAndPrize.remainingCredit,
            },
          },
          "Prize fulfilment failed — credit not deducted",
        );
      }

      await measure("Increment Playcount", () =>
        db.gamificationCampaign.update({
          where: { id: campaign.id },
          data: { playCount: { increment: 1 } },
        }),
      );

      // Atomic guarded decrement — replaces the old blind decrement
      const decremented = await measure("Decrement Remaining Credit", () =>
        db.orderAndPrize.updateMany({
          where: {
            id: orderAndPrize.id,
            shop: context.shop,
            remainingCredit: { gt: 0 },
          },
          data: {
            remainingCredit: { decrement: 1 },
            creditUsage: { increment: 1 },
          },
        }),
      );

      if (decremented.count === 0) {
        // Lost the race — someone else spent the last credit first
        return prepareSuccessResponse(
          {
            success: false,
            order: { remainingCredit: 0 },
          },
          "Credit already exhausted — prize not fulfilled",
        );
      }

      const update = await db.orderAndPrize.findUniqueOrThrow({
        where: { id: orderAndPrize.id },
        include: { campaign: { include: { prizes: true } } },
      });

      const updateResponse = {
        ...update,
        id: Number(update.id),
        orderNumber: Number(update.orderNumber),
        customerID: Number(update.customerID),
      };

      return prepareSuccessResponse(
        {
          success: prizeFullfilment.success,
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
            remainingCredit: prizeFullfilment.success
              ? updateResponse.remainingCredit
              : orderAndPrize.remainingCredit,
          },
          campaign: {
            gameType: prizeFullfilment.success
              ? updateResponse.campaign?.gameType
              : orderAndPrize.campaign.gameType,
          },
        },
        "Prize Added to Order and Prize Successfully",
      );
    }

    // Step 5: Credit based prize — atomic DB writes
    const txResult = await db.$transaction(
      async (tx) => {
        const decremented = await tx.orderAndPrize.updateMany({
          where: {
            id: orderAndPrize.id,
            shop: context.shop,
            remainingCredit: { gt: 0 },
          },
          data: { remainingCredit: { decrement: 1 } },
        });

        if (decremented.count === 0) {
          throw new HttpError("Credit Not Sufficient Enough To Deduct", 422);
        }

        await tx.gamificationCampaign.update({
          where: { id: campaign.id },
          data: { playCount: { increment: 1 } },
        });

        const update = await tx.orderAndPrize.findUniqueOrThrow({
          where: { id: orderAndPrize.id },
          include: { campaign: { include: { prizes: true } } },
        });

        const updateResponse = {
          ...update,
          id: Number(update.id),
          orderNumber: Number(update.orderNumber),
          customerID: Number(update.customerID),
        };

        const prizeFullfilment = await unwrap<{ success: boolean }>(
          await handlePrizeFullfilment(
            ctx,
            { shop: context.shop!, accessToken: context.accessToken! },
            orderID,
            prize,
          ),
        );

        return { success: prizeFullfilment.success, update: updateResponse };
      },
      { timeout: 120000 },
    );

    return prepareSuccessResponse(
      {
        success: txResult.success,
        prize: txResult.success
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
          : null,
        order: {
          remainingCredit: txResult.update
            ? txResult.update.remainingCredit
            : 0,
        },
        campaign: {
          gameType: txResult.update
            ? txResult.update.campaign?.gameType
            : orderAndPrize.campaign.gameType,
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

const handlePrizeFullfilment = async (
  ctx: string,
  context: ShopContext,
  orderID: number,
  prize: Prize,
) => {
  let success = false;
  try {
    if (!context.shop) throw new HttpError("Unauthorized Access", 401);

    let name = null;
    let emailQueued = null;
    let noteQueued = null;
    let cartQueued = null;
    let prizeWinning = null;

    const { id, type, message, discountCode, products } = prize;

    if (type === 1 || type === 3) {
      const response = await fetch(
        `https://${context.shop}/admin/api/2026-04/graphql.json`,
        {
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": context.accessToken,
          },
          method: "POST",
          body: JSON.stringify({
            query: SHOP_SHOW,
          }),
        },
      );

      const body = await response.json();
      if (!response.ok || body.errors) {
        console.error("GraphQL error:", body.errors ?? body);
        throw new Error("Failed to fetch shop from Shopify");
      }

      const { shop } = body.data;
      name = shop.name;
    }

    switch (type) {
      case 1: {
        await measure("Discount Code", async () => {
          emailQueue.add(
            "discount-code",
            {
              type: "discount_code",
              orderID,
              context: { ...context, name },
              prize: {
                discountCode: discountCode ?? "",
                message: message ?? undefined,
              },
            } as EmailJobData,
            {
              attempts: 3,
              backoff: { type: "exponential", delay: 2000 },
            },
          );
          emailQueued = true;
          success = true;
        });
        break;
      }
      case 2: {
        await measure("Add Free Product To Order", async () => {
          cartQueue.add(
            "add-free-products",
            {
              context,
              orderID,
              products: (products ?? []).map((productID: bigint) =>
                Number(productID),
              ),
            } as CartJobData,
            {
              attempts: 3,
              backoff: { type: "exponential", delay: 2000 },
            },
          );
          success = true;
          cartQueued = true;
        });
        break;
      }
      case 4: {
        return prepareSuccessResponse(
          { success: true },
          "Empty Prize Not Added",
        );
      }
      default: {
        break;
      }
    }

    // Adding the prize in db
    await measure("Add Prize To DB", async () => {
      const [addResponse] = await resolveAll([addPrizeToOrder(orderID, id)]);
      if (addResponse.error) {
        prizeWinning = {
          success,
          error: addResponse.error,
        };
      } else {
        prizeWinning = addResponse.data.prizeSnapshot;
      }
    });

    if (prize.type === 3) {
      await measure("Custom Prize", async () => {
        emailQueue.add(
          "custom-prize",
          {
            type: "custom_prize",
            orderID,
            context: { ...context, name },
            prize: {
              name: prize.name,
              message: prize.message ?? undefined,
              image: getFileUrl((prize as unknown as IPrize).imageFile),
            },
          } as EmailJobData,
          {
            attempts: 3,
            backoff: { type: "exponential", delay: 2000 },
          },
        );
        noteQueue.add(
          "add-prize-note",
          {
            context,
            orderID,
          } as NoteJobData,
          {
            attempts: 3,
            backoff: { type: "exponential", delay: 2000 },
          },
        );
        emailQueued = true;
        noteQueued = true;
        success = true;
      });
    }
    log(
      ctx,
      "Prize Fulfillment Successful",
      Object.fromEntries(
        Object.entries({
          emailQueued,
          noteQueued,
          cartQueued,
          prizeWinning,
        }).filter(([, value]) => value !== null),
      ),
    );
    return prepareSuccessResponse(
      { success },
      "Prize Fullfilment Successfull.",
    );
  } catch (err) {
    const errMsg = "Prize Fillment Failed";
    if (err instanceof HttpError) {
      error(
        ctx,
        errMsg,
        `${err.message} ${err.status} ${getStatusText(err.status)}`,
      );
      return prepareFailedResponse(err.message, null, err.status);
    }
    return prepareFailedResponse({ success }, errMsg);
  }
};

const updateOrderStatus = async (
  admin: AdminApiContext,
  shop: string,
  orderID: number,
  status: OrderStatus.Refunded | OrderStatus.Cancelled,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const result = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop },
      include: { campaign: true },
    });

    if (!result) throw new HttpError("Invalid Order ID", 404);

    let remainingCredit = result.remainingCredit ?? 0;
    let newStatus: OrderStatus = status;

    if (status === OrderStatus.Cancelled) {
      remainingCredit = 0;
    } else if (status === OrderStatus.Refunded) {
      const [response] = await resolveAll([
        getOrderByID(admin, Number(result.id)),
      ]);

      if (response.error) throw new Error(response.error);

      const { refundAmount, spentAmount, netAmount } = response.data as IOrder;

      if (result.campaign && refundAmount < spentAmount) {
        // Update order status
        newStatus = OrderStatus.PartiallyRefunded;

        // Calculate new credits
        const { campaign, creditUsage } = result;
        const { creditPerAmount } = campaign;
        const newCredit = Math.max(Math.floor(netAmount / creditPerAmount), 0);
        remainingCredit = Math.max(newCredit - creditUsage, 0);
      } else {
        remainingCredit = 0;
      }
    }

    const updated = await db.orderAndPrize.updateMany({
      where: {
        id: orderID,
        shop,

        // 👇 prevent overwrite if already cancelled
        NOT: {
          status: OrderStatus.Cancelled,
        },
      },
      data: {
        remainingCredit,
        status: newStatus,
      },
    });

    // ✅ If nothing updated → race condition avoided
    if (updated.count === 0) {
      const current = await db.orderAndPrize.findUnique({
        where: { id: orderID, shop },
      });

      return prepareSuccessResponse(
        {
          remainingCredit: current?.remainingCredit,
          status: current?.status,
        },
        "Skipped due to concurrent update",
      );
    }

    // ✅ Fetch updated row (since updateMany doesn't return it)
    const updatedOrder = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop },
    });

    const message =
      status === OrderStatus.Cancelled
        ? "cancelled"
        : newStatus === OrderStatus.PartiallyRefunded
          ? "partially refunded"
          : "refunded";

    return prepareSuccessResponse(
      {
        remainingCredit: updatedOrder?.remainingCredit,
        status: updatedOrder?.status,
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
  handlePrizeFullfilment,
  updateOrderStatus,
};
