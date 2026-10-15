import db from "app/db.server";
import { HttpError } from "app/utils/error";
import { getFileUrl } from "app/utils/file";
import { error, log } from "app/utils/logger";
import { OrderStatus } from "app/constants/enums";
import { GamePlayStatus, OrderAndPrize, Prisma, Prize } from "@prisma/client";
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
  getGameSession,
  createGameSession,
  getActiveGamificationCampaign,
  checkGamificationCampaignExpiryStatus,
  getCustomerDetails,
  sendKlaviyoEvent
  getGamificationCampaignById,
  getProductCollectionMap,
} from "app/api";
import { emailQueue, cartQueue, noteQueue } from "redis/queue";
import { CartJobData, EmailJobData, NoteJobData } from "redis/types";
import { SHOP_SHOW } from "./shopify/query";
import { calculateScopedSpentAmount, getScopedLineItems } from "redis/utils/scoped-credit";
import { unauthenticated } from "app/shopify.server";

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
      where: { campaignID: campaignID, shop: shop, isInternalTest: false  },
      include: { sessions: { include: { prize: { select: { name: true } } } } },
    });

    const data = await Promise.all(
      ordersAndPrizes.map(async (orderAndPrize) => {
        try {
          const [response] = await resolveAll([
            getOrderByID(admin, Number(orderAndPrize.id)),
          ]);
          if (response.error) throw new Error(response.error);
          const order = response.data as IOrder;
          return {
            id: Number(orderAndPrize.id),
            orderNumber: Number(orderAndPrize.orderNumber),
            customerID: Number(orderAndPrize.customerID),
            status: orderAndPrize.status,
            createdAt: orderAndPrize.createdAt,
            order: {
              spentAmount: order.spentAmount,
              refundAmount: order.refundAmount,
              customerName: order.customerName,
            },
            remainingCredit: orderAndPrize.remainingCredit,
            gameLink:
              orderAndPrize.gameToken && orderAndPrize.hmac
                ? buildGameLink(shop, orderAndPrize.gameToken, orderAndPrize.hmac)
                : null,
            prizes: orderAndPrize.sessions
              .filter((item) => {
                if (!item.prizeID || item.status === "PENDING") return false;

                const snapshot = item.prizeSnapshot as unknown as
                  | PrizeSnapshot
                  | undefined;
                return snapshot?.type !== 4;
              })
              .map((item) => {
                const snapshot = item.prizeSnapshot as unknown as
                  | PrizeSnapshot
                  | undefined;
                return snapshot ? snapshot.name : item.prize?.name;
              }),
          } as unknown as Omit<IOrderAndPrize, "campaign">;
        } catch {
          // Skip this order if fetch failed (deleted/invalid/)
          error(ctx,
            `Skipping orderAndPrize id=${orderAndPrize.id} (orderNumber=${orderAndPrize.orderNumber}) for campaignID=${campaignID}:`,
            `Failed to fetch order details from Shopify`);
          return null;
        }
      }),
    );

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
        sessions: { include: { prize: true } } 
      },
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

    const gameVisuals = data.campaign ? buildGameVisualsPayload(data.campaign) : null;

    return prepareSuccessResponse(
      {
        id: Number(data?.id),
        order: { orderNumber: Number(data.orderNumber) },
        customerID: Number(data.customerID),
        campaignID: data.campaignID,
        creditPerAmount: data.campaign?.creditPerAmount,
        selectedGame: data.campaign?.gameType,
        playCount: data.campaign?.playCount,
        prizes: data.campaign?.prizes.map((prize) => ({
          ...prize,
          products: (prize.products ?? []).map((productID) => Number(productID)),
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
    return prepareFailedResponse(error, "Failed to Fetch Order And Prizes By Token");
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

    const [fullCampaignResponse] = await resolveAll([
      getGamificationCampaignById(shop, campaign.data.id),
    ]);
    if (fullCampaignResponse.error) throw new Error(fullCampaignResponse.error);
    if (!fullCampaignResponse.data) {
      return prepareSuccessResponse(null, "No Active Campaign Currently");
    }
    const fullCampaign = fullCampaignResponse.data as IGamificationCampaign;

    const orderAndPrizeResponse = await getOrderAndPrizeByID(shop, order.id);
    const orderAndPrizeResult = await orderAndPrizeResponse.json();
    if (orderAndPrizeResult.error && orderAndPrizeResponse.status !== 404)
      throw new Error(orderAndPrizeResult.error);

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

    // Only resolve collection membership when
    // the campaign actually scopes by collection — most campaigns won't.
    const scopedResources = fullCampaign.scopedResources;
    
    const scopesByCollection = scopedResources?.some((r) => r.type === "COLLECTION") ?? false;
    let lineItemsForMatching = order.lineItems;
    if (scopesByCollection) {
      const { admin } = await unauthenticated.admin(shop);
      const collectionMap = await getProductCollectionMap(
        admin,
        [...new Set(order.lineItems.map((i) => i.productID).filter(Boolean))],
      );
      lineItemsForMatching = order.lineItems.map((item) => ({
        ...item,
        collectionIDs: collectionMap.get(item.productID) ?? [],
      }));
    }

    const scopedLineItemsSnapshot = getScopedLineItems(lineItemsForMatching, scopedResources);
    const scopedSpentAmount = scopedLineItemsSnapshot.reduce((sum, item) => sum + item.amount, 0)

    const credit = Math.floor(scopedSpentAmount / fullCampaign.creditPerAmount!);

    if (credit <= 0)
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
        scopedLineItems: scopedLineItemsSnapshot.length
          ? (scopedLineItemsSnapshot as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        campaign: {
          connect: { id: fullCampaign.id },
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

const startGameSession = async (
  shop: string,
  orderAndPrize: Pick<OrderAndPrize, "campaignID" | "remainingCredit"> & { id: number },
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
      const [gameSession] = await resolveAll([createGameSession(orderAndPrize.id)]);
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
      error(ctx, `Order [${orderAndPrize.order.orderNumber}] Gamification Campaign has expired!`)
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
      error(ctx, `Order [${orderAndPrize.order.orderNumber}] Session Processed `)
      return prepareSuccessResponse({
        success: false,
        code: "SESSION_PROCESSED",
      });
    } else if (gameType && gameType !== campaign.gameType) {
      error(ctx, `Order [${orderAndPrize.order.orderNumber}] Invalid Game Type `)
      return prepareSuccessResponse(
        {
          success: false,
          invalid: true,
          selectedGame: campaign.gameType,
        },
        "Invalid Game Type",
      );
    } else if (orderAndPrize.remainingCredit <= 0) {
      error(ctx, `Order [${orderAndPrize.order.orderNumber}] Credit Not Sufficient Enough To Deduct`)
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
        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Attempting to update order...`)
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
        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Updated order`, updatedOrder)

        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Attempting to update campaign...`)
        const updatedCampaign = await tx.gamificationCampaign.update({
          where: { id: campaign.id },
          data: {
            playCount: {
              increment: 1,
            },
          },
          select: {
            playCount: true,
          },
        });
        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Updated campaign`, updatedCampaign)

        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Attempting to update session [1]...`)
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
        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Updated session [1]`, updatedSession)

        let wonPrize = null;
        const creditPrize = await tx.prize.findFirst({
          where: {
            campaignID: campaign.id,
            winningProbabilityMode: 2,
            winningProbabilityValue: updatedCampaign.playCount,
            deletedAt: null,
          },
          include: { imageFile: true }
        });
        wonPrize = creditPrize ?? null;

        if (!wonPrize) {
          const weightedPrizes = await tx.prize.findMany({
            where: {
              campaignID: campaign.id,
              winningProbabilityMode: 1,
              deletedAt: null,
            },
            include: { imageFile: true }
          });

          const totalWeight = weightedPrizes.reduce(
            (sum, p) => sum + (p.winningProbabilityValue || 0),
            0,
          );

          let random = Math.random() * totalWeight;
          for (const prize of weightedPrizes) {
            random -= prize.winningProbabilityValue || 0;
            if (random <= 0) {
              wonPrize = prize;
              break;
            }
          }
        }

        // Fallback: campaign only has credit-based (mode 2) prizes and both have
        // already been claimed at earlier playCounts — no credit prize matches this
        // playCount, and there's nothing weighted to fall back to. Treat as "no prize".
        if (!wonPrize) {
          log(ctx, `Order [${orderAndPrize.order.orderNumber}] No prize matched — defaulting to No Prize (type 4)`)
          wonPrize = {
            name: "No Prize",
            message: "Better luck next time!",
            type: 4,
            discountCode: null,
            products: [],
          };
        }

        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Attempting to update session [2]...`)
        const updatedGameSession = await tx.gameSession.update({
          where: {
            sessionID: sessionResult.data.sessionID,
          },
          data: {
            prizeID: wonPrize?.id,
            prizeSnapshot: {
              name: wonPrize?.name,
              message: wonPrize?.message,
              type: wonPrize?.type,
              discountCode: wonPrize?.discountCode,
              imageFileID: wonPrize?.imageFileID,
            },
          },
        });
        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Updated session [2]`, updatedGameSession)

        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Handling prize fulfillment...`)
        await handlePrizeFullfilment(
          ctx,
          { shop: context.shop!, accessToken: context.accessToken! },
          orderID,
          wonPrize!,
        );
        log(ctx, `Order [${orderAndPrize.order.orderNumber}] Prize fulfillment successful [2]`, updatedGameSession)

        return {
          gameDetails: {
            prize: {
              name: wonPrize?.name,
              message: wonPrize?.message,
              type: wonPrize?.type,
              discountCode: wonPrize?.discountCode,
              imageUrl: getFileUrl((wonPrize as unknown as IPrize).imageFile),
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

    if (txResult.gameDetails.prize.type === 1 || txResult.gameDetails.prize.type === 3) {
      // Klaviyo owns this email once connected — if it isn't, skip the
      // customer lookup entirely rather than fetching it for nothing,
      // handlePrizeFullfilment already queued the Resend fallback inside
      // the transaction above.
      const klaviyoIntegration = await db.integration.findUnique({
        where: { shop_provider: { shop: context.shop, provider: "KLAVIYO" } },
      });

      if (klaviyoIntegration) {
        const { email: customerEmail, name: customerName } = await getCustomerDetails(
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
        session: txResult.session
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
  prize: Pick<Prize, 'type' | 'name' | 'message' | 'discountCode' | 'products'> ,
) => {
  let success = false;
  try {
    if (!context.shop) throw new HttpError("Unauthorized Access", 401);

    // Klaviyo owns the "you won" email once connected — Resend is the
    // fallback for shops that haven't connected it, so we don't double-send.
    const klaviyoIntegration = await db.integration.findUnique({
      where: { shop_provider: { shop: context.shop, provider: "KLAVIYO" } },
    });
    const useKlaviyo = !!klaviyoIntegration;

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

    if (!result) {
      // Not every order gets a row here — only ones that earned credit.
      // A cancel/refund on an order that never qualified is expected,
      // not an error.
      return prepareSuccessResponse(
        { skipped: true },
        "No credit-bearing order found for this ID — nothing to update",
      );
    }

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

const ELIGIBLE_GAME_VISUALS_TYPES = [1, 2];

const buildGameVisualsPayload = (campaign: {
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
} | null) => {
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
    playAgainButtonBorderColorEnabled: campaign.playAgainButtonBorderColorEnabled,
    playAgainButtonBorderColor: campaign.playAgainButtonBorderColor,
  };
};

export {
  getOrdersAndPrizes,
  getOrdersAndPrizesByCampaignID,
  getOrderAndPrizeByID,
  getOrderAndPrizeByToken,
  startGameSession,
  createOrderAndPrize,
  // addPrizeToOrderAndPrize,
  claimGamePrize,
  handlePrizeFullfilment,
  updateOrderStatus,
  buildGameVisualsPayload
};
