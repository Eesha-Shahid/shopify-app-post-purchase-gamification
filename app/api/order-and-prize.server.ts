import db from "app/db.server";
import { HttpError } from "app/utils/error";
import { getFileUrl } from "app/utils/file";
import { error, log } from "app/utils/logger";
import { GamePlayStatus, OrderAndPrize, Prize } from "@prisma/client";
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
  IPrize,
  PrizeSnapshot,
  IOrderAndPrize,
  ShopContext,
  ICouponAutoGenerateConfig,
} from "app/definitions/types";
import {
  getOrderSummariesByIDs,
  getGameSession,
  createGameSession,
  checkGamificationCampaignExpiryStatus,
  getCustomerDetails,
  sendKlaviyoEvent,
  getUsageRecordAmounts,
  generateWinnerCoupon,
} from "app/api";
import { emailQueue, cartQueue, noteQueue } from "redis/queue";
import { CartJobData, EmailJobData, NoteJobData } from "redis/types";
import { SHOP_SHOW } from "./shopify/query";
import { isFeatureEnabled } from "app/utils/feature-flag.server";

const USAGE_RECORD_AMOUNTS_ENABLED =
  process.env.ENABLE_USAGE_RECORD_AMOUNTS === "true";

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
      isInternalTest: boolean;
    } = { shop, createdAt: {}, isInternalTest: false };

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
  const ctx = "api/order-and-prize.server.ts";
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);

    const ordersAndPrizes = await db.orderAndPrize.findMany({
      where: { campaignID: campaignID, shop: shop, isInternalTest: false },
      include: { sessions: { include: { prize: { select: { name: true } } } } },
    });

    // Collect every usage-charge id across ALL orders up front — one
    // batched Shopify call instead of one per row in the table.
    type EditUsageCharge = {
      editID: string;
      shopifyChargeId: string;
      amountUSD?: number;
    };

    const getEditCharges = (orderAndPrize: (typeof ordersAndPrizes)[number]) =>
      (orderAndPrize.editUsageCharges as unknown as EditUsageCharge[]) ?? [];

    // Legacy charge ids only — real AppUsageRecord ids from the old Billing
    // API, which have no locally-stored amount and must be looked up live.
    // App Pricing charges carry their actual billed USD amount locally
    // (there's no Shopify read-back API for App Events charges), so they're
    // excluded here and summed directly via getLocallyTrackedTotal instead.
    const getLegacyChargeIDs = (
      orderAndPrize: (typeof ordersAndPrizes)[number],
    ) => {
      const ids: string[] = [];
      if (
        orderAndPrize.usageChargeId &&
        orderAndPrize.usageChargeAmountUSD == null
      ) {
        ids.push(orderAndPrize.usageChargeId);
      }
      for (const c of getEditCharges(orderAndPrize)) {
        if (c.shopifyChargeId && c.amountUSD == null)
          ids.push(c.shopifyChargeId);
      }
      return ids;
    };

    const getLocallyTrackedTotal = (
      orderAndPrize: (typeof ordersAndPrizes)[number],
    ) => {
      let total = 0;
      if (orderAndPrize.usageChargeAmountUSD != null) {
        total += orderAndPrize.usageChargeAmountUSD;
      }
      for (const c of getEditCharges(orderAndPrize)) {
        if (c.amountUSD != null) total += c.amountUSD;
      }
      return total;
    };

    const getRefundCreditTotal = (
      orderAndPrize: (typeof ordersAndPrizes)[number],
    ) =>
      (
        (orderAndPrize.refundAppCredits as unknown as Array<{
          refundID: string;
          amount: number;
        }>) ?? []
      ).reduce((sum, c) => sum + (c.amount ?? 0), 0);

    const getEditCreditTotal = (
      orderAndPrize: (typeof ordersAndPrizes)[number],
    ) =>
      (
        (orderAndPrize.editUsageCredits as unknown as Array<{
          editID: string;
          amount: number;
        }>) ?? []
      ).reduce((sum, c) => sum + (c.amount ?? 0), 0);

    // Amounts of legacy charges (no locally stored USD amount) come from
    // Shopify. Off unless ENABLE_USAGE_RECORD_AMOUNTS=true (set on staging
    // only); when off, those charges count as 0 in totalAmountCharged.
    let amountById: Record<string, number> = {};
    if (USAGE_RECORD_AMOUNTS_ENABLED) {
      const allChargeIDs = ordersAndPrizes.flatMap(getLegacyChargeIDs);
      const [amountsResponse] = await resolveAll([
        getUsageRecordAmounts(admin, allChargeIDs),
      ]);
      if (amountsResponse.error) {
        error(
          ctx,
          "Failed to fetch usage record amounts, amounts will show as 0",
          {
            campaignID,
            error: amountsResponse.error,
          },
        );
      } else {
        amountById = amountsResponse.data;
      }
    }

    const orderSummaries = await getOrderSummariesByIDs(
      admin,
      ordersAndPrizes.map((orderAndPrize) => Number(orderAndPrize.id)),
    );

    const data = ordersAndPrizes.map((orderAndPrize) => {
      const order = orderSummaries.get(Number(orderAndPrize.id));
      if (!order) {
        error(
          ctx,
          `Skipping orderAndPrize id=${orderAndPrize.id} (orderNumber=${orderAndPrize.orderNumber}) for campaignID=${campaignID}`,
          { shop, reason: "Order deleted or has no customer on Shopify" },
        );
        return null;
      }

      const legacyChargeIDsForOrder = getLegacyChargeIDs(orderAndPrize);

      const totalAmountCharged = Math.max(
        legacyChargeIDsForOrder.reduce(
          (sum, id) => sum + (amountById[id] ?? 0),
          0,
        ) +
          getLocallyTrackedTotal(orderAndPrize) -
          getRefundCreditTotal(orderAndPrize) -
          getEditCreditTotal(orderAndPrize),
        0,
      );

      return {
        id: Number(orderAndPrize.id),
        orderNumber: Number(orderAndPrize.orderNumber),
        customerID: Number(orderAndPrize.customerID),
        status: orderAndPrize.status,
        createdAt: orderAndPrize.createdAt,
        order: {
          spentAmount: order.spentAmount,
          refundAmount: order.refundAmount,
          subtotalAmount: order.subtotalAmount,
          customerName: order.customerName,
        },
        remainingCredit: orderAndPrize.remainingCredit,
        totalAmountCharged,
        gameLink:
          orderAndPrize.gameToken && orderAndPrize.hmac
            ? buildGameLink(
                shop,
                orderAndPrize.gameToken,
                orderAndPrize.hmac,
              )
            : null,
        prizes: orderAndPrize.sessions
          .filter((item) => {
            if (!item.prizeID || item.status === "PENDING") return false;
            const snapshot = item.prizeSnapshot as unknown as
              PrizeSnapshot | undefined;
            return snapshot?.type !== 4;
          })
          .map((item) => {
            const snapshot = item.prizeSnapshot as unknown as
              PrizeSnapshot | undefined;
            return snapshot ? snapshot.name : item.prize?.name;
          }),
      } as unknown as Omit<IOrderAndPrize, "campaign">;
    });

    const filteredData = data.filter(
      (item): item is Omit<IOrderAndPrize, "campaign"> => item !== null,
    );

    return prepareSuccessResponse(
      filteredData,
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
      include: {
        campaign: { include: { generatedPreviewImage: true } },
        sessions: { include: { prize: true } },
      },
    });
    if (!data) throw new HttpError("Order And Prize Not Found", 404);

    const { sessions, ...rest } = data;
    const response = {
      ...rest,
      id: Number(data.id),
      orderNumber: Number(data.orderNumber),
      customerID: Number(data.customerID),
      gameType: data.campaign?.gameType,
      prizes: sessions.map((session) => ({
        ...session,
        orderAndPrizeID: Number(session.orderAndPrizeID),
        prize: session.prize
          ? {
              ...session.prize,
              products: (session.prize.products ?? []).map((productID) =>
                Number(productID),
              ),
            }
          : null,
      })),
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
              include: { imageFile: true },
            },
            backgroundImage: true,
            backgroundImageMobile: true,
            giftBoxClosedImage: true,
            giftBoxOpenImage: true,
          },
        },
      },
    });

    if (!data) throw new HttpError("Order And Prize Not Found", 404);

    const expired =
      data.campaign?.status === 2 || data.campaign?.deletedAt != null;

    const gameVisuals = data.campaign
      ? buildGameVisualsPayload(data.campaign)
      : null;

    return prepareSuccessResponse(
      {
        id: Number(data?.id),
        order: { orderNumber: Number(data.orderNumber) },
        customerID: Number(data.customerID),
        campaignID: data.campaignID,
        customerID: Number(data.customerID),
        creditPerAmount: data.campaign?.creditPerAmount,
        scopeType: data.campaign?.scopeType ?? "ALL",
        scopedResources: data.campaign?.scopedResources ?? null,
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
        gameVisuals, // ← new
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

const startGameSession = async (
  shop: string,
  orderAndPrize: Pick<OrderAndPrize, "campaignID" | "remainingCredit"> & {
    id: number;
  },
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const campaign = await db.gamificationCampaign.findFirst({
      where: { id: orderAndPrize.campaignID, shop: shop },
      include: {
        prizes: { include: { imageFile: true } },
        backgroundImage: true,
        backgroundImageMobile: true,
        giftBoxClosedImage: true,
        giftBoxOpenImage: true,
      },
    });
    const campaignStatus = calculateCampaignStatus(
      campaign?.status as number,
      campaign?.start as unknown as string,
      campaign?.end as unknown as string,
    );
    const expired = campaignStatus === 2 || campaign?.deletedAt != null;

    const mappedPrizes: Partial<IPrize>[] = (campaign?.prizes ?? [])
      .filter((prize) => prize.deletedAt === null)
      .map((prize) => ({
        name: prize.name,
        type: prize.type,
        imageFile: prize.imageFile,
      }));

    let session = null;
    if (!expired) {
      const [gameSession] = await resolveAll([
        createGameSession(orderAndPrize.id),
      ]);
      if (gameSession.error) throw new Error(gameSession.error);
      session = gameSession.data;
    }

    const gameVisuals = campaign ? buildGameVisualsPayload(campaign) : null;

    return prepareSuccessResponse(
      {
        gameDetails: {
          remainingCredit: orderAndPrize.remainingCredit,
          selectedGame: campaign?.gameType,
          expired,
          prizes: mappedPrizes,
          gameVisuals,
        },
        session,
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

const isAutoGenerateCoupon = (
  p:
    | { type: number; couponMode?: string | null; couponAutoGenerate?: unknown }
    | null
    | undefined,
) =>
  !!p &&
  p.type === 1 &&
  p.couponMode === "AUTO_GENERATE" &&
  !!p.couponAutoGenerate;

type WonPrize = Pick<
  Prize,
  "name" | "message" | "type" | "discountCode" | "products"
> &
  Partial<
    Pick<Prize, "id" | "imageFileID" | "couponMode" | "couponAutoGenerate">
  > & { imageFile?: { id: string; url: string } | null };

const claimGamePrize = async (
  context: Omit<ShopContext, "accessToken"> & {
    accessToken: string | undefined;
  },
  orderAndPrize: IOrderAndPrize & { campaignID: number; customerID: number },
  gameType: number,
  sessionID: string,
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
      error(
        ctx,
        `Order [${orderAndPrize.order.orderNumber}] Gamification Campaign has expired!`,
      );
      return prepareSuccessResponse(
        { success: false, expired: campaign.expired },
        "Gamification Campaign has expired!",
      );
    }

    // Step 2: Check  Session Status
    const sessionResponse = await getGameSession(sessionID);
    const sessionResult = await sessionResponse.json();
    if (
      !sessionResponse.ok &&
      sessionResponse.status !== 400 &&
      sessionResponse.status !== 404
    ) {
      throw new HttpError(sessionResult.error);
    }

    if (sessionResult.data.status === GamePlayStatus.COMPLETED) {
      error(
        ctx,
        `Order [${orderAndPrize.order.orderNumber}] Session Processed `,
      );
      return prepareSuccessResponse({
        success: false,
        code: "SESSION_PROCESSED",
      });
    } else if (gameType && gameType !== campaign.gameType) {
      error(
        ctx,
        `Order [${orderAndPrize.order.orderNumber}] Invalid Game Type `,
      );
      return prepareSuccessResponse(
        {
          success: false,
          invalid: true,
          selectedGame: campaign.gameType,
        },
        "Invalid Game Type",
      );
    } else if (orderAndPrize.remainingCredit <= 0) {
      error(
        ctx,
        `Order [${orderAndPrize.order.orderNumber}] Credit Not Sufficient Enough To Deduct`,
      );
      return prepareSuccessResponse(
        {
          success: false,
          remainingCredit: 0,
        },
        "Credit Not Sufficient Enough To Deduct",
      );
    }

    // Step 5: Credit based prize — atomic DB writes
    const txResult = await db.$transaction(
      async (tx) => {
        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Attempting to update order...`,
        );
        const updatedOrder = await tx.orderAndPrize.update({
          where: {
            id: orderAndPrize.id,
            shop: context.shop,
            remainingCredit: { gt: 0 },
          },
          data: {
            remainingCredit: { decrement: 1 },
            creditUsage: { increment: 1 },
          },
          select: {
            remainingCredit: true,
            campaign: {
              select: {
                gameType: true,
                prizes: true,
              },
            },
          },
        });
        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Updated order`,
          updatedOrder,
        );

        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Attempting to update campaign...`,
        );
        const updatedCampaign = await tx.gamificationCampaign.update({
          where: { id: campaign.id },
          data: {
            playCount: {
              increment: 1,
            },
          },
          select: {
            name: true,
            playCount: true,
          },
        });
        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Updated campaign`,
          updatedCampaign,
        );

        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Attempting to update session [1]...`,
        );
        const updatedSession = await tx.gameSession.update({
          where: {
            sessionID: sessionResult.data.sessionID,
          },
          data: {
            playNumber: updatedCampaign.playCount,
            status: GamePlayStatus.COMPLETED,
            completedAt: new Date(),
          },
        });
        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Updated session [1]`,
          updatedSession,
        );

        const creditPrize = await tx.prize.findFirst({
          where: {
            campaignID: campaign.id,
            winningProbabilityMode: 2,
            winningProbabilityValue: updatedCampaign.playCount,
            deletedAt: null,
          },
          include: { imageFile: true },
        });

        const weightedPrizes = await tx.prize.findMany({
          where: {
            campaignID: campaign.id,
            winningProbabilityMode: 1,
            deletedAt: null,
          },
          include: { imageFile: true },
        });

        // A prize that reached its limit leaves the draw, so the remaining
        // prizes share its chance in proportion to their percentages.
        const availablePrizes = weightedPrizes.filter(
          (p) => p.winnerLimit == null || p.winnerCount < p.winnerLimit,
        );

        const pickWeighted = (pool: typeof weightedPrizes) => {
          const totalWeight = pool.reduce(
            (sum, p) => sum + (p.winningProbabilityValue || 0),
            0,
          );
          let random = Math.random() * totalWeight;
          for (const prize of pool) {
            random -= prize.winningProbabilityValue || 0;
            if (random <= 0) return prize;
          }
          return null;
        };

        let wonPrize: WonPrize | null =
          creditPrize ?? pickWeighted(availablePrizes);

        // Auto-generate coupons: create this winner's code now so the game
        // screen, email and Klaviyo all receive the real code.
        let generatedCode: string | null = null;
        if (isAutoGenerateCoupon(wonPrize)) {
          try {
            const generated = await generateWinnerCoupon(
              ctx,
              { shop: context.shop!, accessToken: context.accessToken! },
              {
                config: wonPrize!.couponAutoGenerate as unknown as ICouponAutoGenerateConfig,
                prizeID: wonPrize!.id!,
                prizeName: wonPrize!.name,
                campaignID: campaign.id,
                campaignName: updatedCampaign.name,
                sessionID: sessionResult.data.sessionID,
                customerID: Number(orderAndPrize.customerID),
                orderID,
                orderNumber: Number(orderAndPrize.order.orderNumber),
              },
            );
            generatedCode = generated.code;
          } catch (err) {
            error(
              ctx,
              `Order [${orderAndPrize.order.orderNumber}] Coupon generation failed, assigning another prize`,
              err,
            );
            wonPrize = pickWeighted(
              availablePrizes.filter((p) => !isAutoGenerateCoupon(p)),
            );
          }
        }

        // Fallback: nothing matched (or every remaining prize was unavailable)
        // — treat as "no prize".
        if (!wonPrize) {
          log(
            ctx,
            `Order [${orderAndPrize.order.orderNumber}] No prize matched — defaulting to No Prize (type 4)`,
          );
          wonPrize = {
            name: "No Prize",
            message: "Better luck next time!",
            type: 4,
            discountCode: null,
            products: [],
          };
        }

        // Count this win towards the prize's quantity limit
        if (wonPrize.id != null) {
          await tx.prize.update({
            where: { id: wonPrize.id },
            data: { winnerCount: { increment: 1 } },
          });
        }

        // The generated code replaces the (empty) discountCode of an auto prize
        const finalPrize: WonPrize = generatedCode
          ? { ...wonPrize, discountCode: generatedCode }
          : wonPrize;

        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Attempting to update session [2]...`,
        );
        const updatedGameSession = await tx.gameSession.update({
          where: {
            sessionID: sessionResult.data.sessionID,
          },
          data: {
            prizeID: wonPrize?.id,
            prizeSnapshot: {
              name: finalPrize?.name,
              message: finalPrize?.message,
              type: finalPrize?.type,
              discountCode: finalPrize?.discountCode,
              imageFileID: finalPrize?.imageFileID,
            },
          },
        });
        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Updated session [2]`,
          updatedGameSession,
        );

        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Handling prize fulfillment...`,
        );
        await handlePrizeFullfilment(
          ctx,
          { shop: context.shop!, accessToken: context.accessToken! },
          orderID,
          finalPrize,
        );
        log(
          ctx,
          `Order [${orderAndPrize.order.orderNumber}] Prize fulfillment successful [2]`,
          updatedGameSession,
        );

        return {
          gameDetails: {
            prize: {
              name: finalPrize?.name,
              message: finalPrize?.message,
              type: finalPrize?.type,
              discountCode: finalPrize?.discountCode,
              imageUrl: getFileUrl((finalPrize as unknown as IPrize).imageFile),
            },
            remainingCredit: updatedOrder.remainingCredit,
          },
          session: {
            sessionID: updatedGameSession.sessionID,
            status: updatedGameSession.status,
          },
        };
      },
      { timeout: 120000 },
    );

    if (
      txResult.gameDetails.prize.type === 1 ||
      txResult.gameDetails.prize.type === 3
    ) {
      // Klaviyo owns this email once connected — if it isn't, skip the
      // customer lookup entirely rather than fetching it for nothing,
      // handlePrizeFullfilment already queued the Resend fallback inside
      // the transaction above.
      const klaviyoIntegration = await db.integration.findUnique({
        where: { shop_provider: { shop: context.shop, provider: "KLAVIYO" } },
      });

      if (klaviyoIntegration) {
        const { email: customerEmail, name: customerName } =
          await getCustomerDetails(
            context.shop,
            Number(orderAndPrize.customerID),
          );

        if (customerEmail) {
          const prize = txResult.gameDetails.prize;
          sendKlaviyoEvent(context.shop, {
            eventName: "Prize Won",
            email: customerEmail,
            uniqueId: `${sessionID}-prize-won`,
            properties: {
              "Prize Type": prize.type,
              "Prize Name": prize.name,
              "Prize Message": prize.message ?? null,
              "Discount Code": prize.type === 1 ? prize.discountCode : null,
              "Order Number": orderAndPrize.order.orderNumber,
              "Prize Image": prize.imageUrl ?? null,
              "Customer Name": customerName ?? null,
            },
            profileProperties: {
              "ShopXR Last Prize Won": prize.name,
              "ShopXR Points Balance": txResult.gameDetails.remainingCredit,
            },
          });
        }
      }
    }

    return prepareSuccessResponse(
      {
        success: true,
        gameDetails: txResult.gameDetails,
        session: txResult.session,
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
  prize: Pick<Prize, "type" | "name" | "message" | "discountCode" | "products">,
) => {
  let success = false;
  try {
    if (!context.shop) throw new HttpError("Unauthorized Access", 401);

    // Klaviyo owns the "you won" email once connected — Resend is the
    // fallback for shops that haven't connected it, so we don't double-send.
    const klaviyoIntegration = await db.integration.findUnique({
      where: { shop_provider: { shop: context.shop, provider: "KLAVIYO" } },
    });
    const klaviyoFeatureEnabled = await isFeatureEnabled(
      "klaviyo",
      context.shop,
    );
    const useKlaviyo = !!klaviyoIntegration && klaviyoFeatureEnabled;

    let name = null;
    let emailQueued = null;
    let noteQueued = null;
    let cartQueued = null;

    const { type, message, discountCode, products } = prize;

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
        if (!useKlaviyo) {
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
              { attempts: 3, backoff: { type: "exponential", delay: 2000 } },
            );
            emailQueued = true;
            success = true;
          });
        } else {
          success = true; // Klaviyo event handles the email, this step just confirms fulfillment logic completed
        }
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
      case 3: {
        await measure("Custom Prize", async () => {
          if (!useKlaviyo) {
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
              { attempts: 3, backoff: { type: "exponential", delay: 2000 } },
            );
            emailQueued = true;
          }
          // Order note is internal record-keeping, not customer-facing —
          // stays independent of which email provider is active.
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
          noteQueued = true;
          success = true;
        });
        break;
      }
      default: {
        break;
      }
    }

    log(
      ctx,
      "Prize Fulfillment Successful",
      Object.fromEntries(
        Object.entries({
          emailQueued,
          noteQueued,
          cartQueued,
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

const ELIGIBLE_GAME_VISUALS_TYPES = [1, 2];

const buildGameVisualsPayload = (
  campaign: {
    gameVisualsEnabled: boolean;
    gameType: number;
    backgroundImage: { id: string; url: string } | null;
    backgroundImageMobile: { id: string; url: string } | null;
    giftBoxClosedImage: { id: string; url: string } | null;
    giftBoxOpenImage: { id: string; url: string } | null;
    textFont: string | null;
    buttonTextFont: string | null;
    congratsMessageColorEnabled: boolean;
    congratsMessageColor: string | null;
    playAgainTextColorEnabled: boolean;
    playAgainTextColor: string | null;
    playAgainButtonColorEnabled: boolean;
    playAgainButtonColor: string | null;
    playAgainButtonBorderColorEnabled: boolean;
    playAgainButtonBorderColor: string | null;
  } | null,
) => {
  if (
    !campaign ||
    !campaign.gameVisualsEnabled ||
    !ELIGIBLE_GAME_VISUALS_TYPES.includes(campaign.gameType)
  ) {
    return null;
  }

  return {
    backgroundImage: campaign.backgroundImage,
    backgroundImageMobile: campaign.backgroundImageMobile,
    giftBoxClosedImage: campaign.giftBoxClosedImage,
    giftBoxOpenImage: campaign.giftBoxOpenImage,
    textFont: campaign.textFont,
    buttonTextFont: campaign.buttonTextFont,
    congratsMessageColorEnabled: campaign.congratsMessageColorEnabled,
    congratsMessageColor: campaign.congratsMessageColor,
    playAgainTextColorEnabled: campaign.playAgainTextColorEnabled,
    playAgainTextColor: campaign.playAgainTextColor,
    playAgainButtonColorEnabled: campaign.playAgainButtonColorEnabled,
    playAgainButtonColor: campaign.playAgainButtonColor,
    playAgainButtonBorderColorEnabled:
      campaign.playAgainButtonBorderColorEnabled,
    playAgainButtonBorderColor: campaign.playAgainButtonBorderColor,
  };
};

export {
  getOrdersAndPrizes,
  getOrdersAndPrizesByCampaignID,
  getOrderAndPrizeByID,
  getOrderAndPrizeByToken,
  startGameSession,
  claimGamePrize,
  handlePrizeFullfilment,
  buildGameVisualsPayload,
};
