import { getActiveGamificationCampaign, resolveUsageLineItem } from "redis/api";
import {
  IGamificationCampaign,
  IOrder,
  IOrderLineItem,
  IPrize,
} from "app/definitions/types";
import { prepareFailedResponse, prepareSuccessResponse } from "app/utils";
import { HttpError } from "app/utils/error";
import { resolveAll, signGameToken } from "redis/utils";
import db from "app/db.server";
import { error, log } from "app/utils/logger";
import {
  buildCampaignSnapshot,
  calculateCredit,
  getScopedLineItems,
  roundToCents,
} from "redis/utils/scoped-credit";
import { getGamificationCampaignById, getProductCollectionMap } from "app/api";
import { unauthenticated } from "app/shopify.server";
import { Prisma } from "@prisma/client";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { OrderLineItemNode } from "redis/types";
import {
  GET_ORDER_DETAILS_FOR_CREDIT_FALLBACK,
  GET_ORDER_TRANSACTIONS,
} from "./query";
import { randomUUID } from "crypto";
import { finalizeOrderCreditGrant } from "redis/utils/finalize-order-credit";
import {
  calculateNetAmount,
  toIOrderLineItem,
} from "redis/utils/order-line-items";
import { checkActiveSubscription } from "./billing.server";
import { TAGS_ADD } from "./mutation";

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

const getGiftCardRedeemedAmount = async (
  admin: AdminApiContext,
  orderID: number,
): Promise<number> => {
  const response = await admin.graphql(GET_ORDER_TRANSACTIONS, {
    variables: { id: `gid://shopify/Order/${orderID}` },
  });
  const { data } = await response.json();
  const transactions = data?.order?.transactions ?? [];

  return transactions
    .filter(
      (t: { gateway: string; status: string; kind: string }) =>
        t.gateway === "gift_card" &&
        t.status === "SUCCESS" &&
        (t.kind === "CAPTURE" || t.kind === "SALE"),
    )
    .reduce(
      (sum: number, t: { amountSet?: { shopMoney?: { amount: string } } }) =>
        sum + Number(t.amountSet?.shopMoney?.amount ?? 0),
      0,
    );
};

const POS_ORDER_EXCLUDED =
  "Order Excluded: Shopify POS orders are excluded from this campaign";

// Why createOrderAndPrize succeeded without creating anything, as a skip
// reason for the job metrics.
export const noOrderAndPrizeReason = (message?: string) =>
  message === POS_ORDER_EXCLUDED ? "pos_order_excluded" : "no_active_campaign";

const createOrderAndPrize = async (
  shop: string,
  order: Omit<
    IOrder,
    | "customerName"
    | "customerEmail"
    // | "customerPhone"
    | "refundAmount"
    | "refundedProductAmount"
    | "subtotalAmount"
    | "netAmount"
    | "remainingCredit"
    | "gameLink"
    | "currencyCode"
    | "refunds"
  > & { hasCheckoutToken: boolean },
): Promise<Response> => {
  const ctx = "order-and-prize.server.ts (createOrderAndPrize)";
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

    // Shopify POS orders do have a checkout token, so they're matched by name.
    // Other POS apps choose their own source name, so those are recognised by
    // the missing token, which also covers marketplace and wholesale orders.
    if (
      fullCampaign.excludePosOrders &&
      (order.sourceName === "pos" || !order.hasCheckoutToken)
    ) {
      log(
        ctx,
        "Skipping OrderAndPrize creation: POS order excluded by campaign setting",
        {
          orderID: order.id,
          sourceName: order.sourceName,
          hasCheckoutToken: order.hasCheckoutToken,
        },
      );
      return prepareSuccessResponse(null, POS_ORDER_EXCLUDED);
    }

    const orderAndPrizeResponse = await getOrderAndPrizeByID(shop, order.id);
    const orderAndPrizeResult = await orderAndPrizeResponse.json();
    if (orderAndPrizeResult.error && orderAndPrizeResponse.status !== 404)
      throw new Error(orderAndPrizeResult.error);

    if (orderAndPrizeResult.data) {
      const existingScopedLineItems = Array.isArray(
        orderAndPrizeResult.data.scopedLineItems,
      )
        ? (orderAndPrizeResult.data.scopedLineItems as Array<{
            amount: number;
          }>)
        : [];
      const existingScopedSpentAmount = existingScopedLineItems.reduce(
        (sum, item) => sum + item.amount,
        0,
      );

      return prepareSuccessResponse(
        {
          alreadyExisted: true,
          remainingCredit: orderAndPrizeResult.data.remainingCredit,
          usageChargeId: orderAndPrizeResult.data.usageChargeId ?? null,
          scopedSpentAmount: existingScopedSpentAmount,
        },
        "Order And Prize Already Exists",
      );
    }

    // Only resolve collection membership when
    // the campaign actually scopes by collection — most campaigns won't.
    const scopedResources = fullCampaign.scopedResources;
    const scopeType = fullCampaign.scopeType;
    const scopesByCollection =
      scopeType === "SPECIFIC" &&
      (scopedResources?.some((r) => r.type === "COLLECTION") ?? false);
    let lineItemsForMatching = order.lineItems;
    if (scopesByCollection) {
      const { admin } = await unauthenticated.admin(shop);
      const collectionMap = await getProductCollectionMap(admin, [
        ...new Set(order.lineItems.map((i) => i.productID).filter(Boolean)),
      ]);
      lineItemsForMatching = order.lineItems.map((item) => ({
        ...item,
        collectionIDs: collectionMap.get(item.productID) ?? [],
      }));
    }

    const scopedLineItemsSnapshot = getScopedLineItems(
      lineItemsForMatching,
      scopeType,
      scopedResources,
    );

    // Keep each item's full original price in the stored snapshot — refund
    // recompute (computeScopedRefund) needs the untouched per-product
    // amounts, since once any product is actually refunded, credit is based
    // purely on the remaining products' own original prices, with the gift
    // card no longer factored in at all (see the gift-card refund design).
    const scopedSpentAmountOriginal = roundToCents(
      scopedLineItemsSnapshot.reduce((sum, item) => sum + item.amount, 0),
    );

    let scopedSpentAmount = scopedSpentAmountOriginal;

    if (order.hasGiftCardPayment) {
      const { admin } = await unauthenticated.admin(shop);
      const giftCardAmount = await getGiftCardRedeemedAmount(admin, order.id);

      if (giftCardAmount > 0) {
        // A gift card applied as payment isn't a product — it's a flat,
        // order-level reduction of the basis both game credit and the
        // usage-fee charge are computed from, not a per-item proration.
        scopedSpentAmount = roundToCents(
          Math.max(scopedSpentAmountOriginal - giftCardAmount, 0),
        );
        log(
          ctx,
          "Reduced scoped spent amount for gift card redemption (flat subtraction)",
          {
            orderID: order.id,
            giftCardAmount,
            scopedSpentAmountOriginal,
            scopedSpentAmount,
          },
        );
      }
    }

    const campaignSnapshot = buildCampaignSnapshot(fullCampaign);
    const credit = calculateCredit(
      scopedSpentAmount,
      fullCampaign.creditPerAmount!,
      campaignSnapshot.maxCredit,
    );

    log(ctx, "Computing scoped credit", {
      orderID: order.id,
      scopedResources,
      lineItemsForMatching,
      scopedSpentAmount,
      creditPerAmount: fullCampaign.creditPerAmount,
      maxCredit: campaignSnapshot.maxCredit,
      credit,
    });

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
        scopedLineItems: scopedLineItemsSnapshot.length
          ? (scopedLineItemsSnapshot as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        creditBasisAmount: scopedSpentAmount,
        campaignSnapshot: campaignSnapshot as unknown as Prisma.InputJsonValue,
        originalCredit: credit,
        remainingCredit: credit,
        creditUsage: 0,
        campaign: {
          connect: { id: fullCampaign.id },
        },
      },
    });

    try {
      const { admin } = await unauthenticated.admin(shop);
      await admin.graphql(TAGS_ADD, {
        variables: {
          id: `gid://shopify/Order/${order.id}`,
          tags: ["ShopXR Post Purchase Gamification"],
        },
      });
    } catch (tagErr) {
      log(ctx, "Failed to tag order as credit-qualifying", {
        orderID: order.id,
        error: tagErr,
      });
    }

    return prepareSuccessResponse(
      {
        remainingCredit: orderAndPrize.remainingCredit,
        scopedSpentAmount,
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

const createOrderAndPrizeFallback = async (params: {
  shop: string;
  orderID: string;
  editID: string;
  admin: AdminApiContext;
  accessToken: string;
  orderGID: string;
  allLineItems: OrderLineItemNode[];
}) => {
  const ctx = "api/order-and-prize.server.ts (fallback creation)";
  const { shop, orderID, editID, admin, accessToken, orderGID, allLineItems } =
    params;

  const response = await admin.graphql(GET_ORDER_DETAILS_FOR_CREDIT_FALLBACK, {
    variables: { id: orderGID },
  });
  const body = await response.json();
  const order = body.data?.order;

  if (!order?.customer?.id) {
    error(ctx, "Could not fetch order/customer details for fallback creation", {
      shop,
      orderID,
      editID,
    });
    return { error: "order_or_customer_not_found" };
  }

  const customerID = order.customer.id.split("/").pop();
  const orderNumber = Number(String(order.name).replace(/^#/, ""));

  // Build the SAME shape createOrderAndPrize expects from the normal path,
  // but from the order's FULL current line-item list, not just this edit's
  // additions — this is the whole point of the fallback.
  const lineItems: IOrderLineItem[] = allLineItems.map((item) =>
    toIOrderLineItem(item, calculateNetAmount(item)),
  );

  // gameToken only needs to be unique and signable, it doesn't need to be
  // Shopify's own checkout token.
  const gameToken = randomUUID();
  const hmac = signGameToken(gameToken);

  const context = { shop, accessToken };

  // Same usage-subscription gate order.worker.ts applies before granting
  // credit at all — a shop without an active subscription shouldn't get
  // credit here either, even via the fallback path.
  const [resolveResponse] = await resolveAll([resolveUsageLineItem(context)]);
  const hasLegacyUsageSubscription =
    !resolveResponse.error && !!resolveResponse.data;
  const hasActiveSubscription =
    hasLegacyUsageSubscription ||
    (await checkActiveSubscription(shop, accessToken));

  if (!hasActiveSubscription) {
    log(
      ctx,
      "Skipped fallback creation: shop has no active usage subscription (legacy or App Pricing)",
      {
        shop,
        orderID,
        editID,
      },
    );
    return { skipped: true, reason: "no_active_subscription" };
  }

  const hasGiftCardPayment = (order.transactions ?? []).some(
    (t: { gateway: string; status: string }) =>
      t.gateway === "gift_card" && t.status === "SUCCESS",
  );

  const createResponse = await createOrderAndPrize(shop, {
    id: Number(orderID),
    orderNumber,
    customerID: Number(customerID),
    spentAmount: Number(order.subtotalPriceSet.shopMoney.amount),
    lineItems,
    refundedLineItems: [],
    gameToken,
    hmac,
    sourceName: order.sourceName,
    hasCheckoutToken: !!order.checkoutToken,
    hasGiftCardPayment,
  });

  const createResult = await createResponse.json();

  log(ctx, "createOrderAndPrize response (fallback)", {
    shop,
    orderID,
    editID,
    status: createResponse.status,
    result: createResult,
  });

  if (createResult.error && createResponse.status !== 422) {
    throw new Error(createResult.error); // → BullMQ retry, same as order.worker.ts
  }

  if (createResult.error && createResponse.status === 422) {
    log(ctx, "Fallback: still below credit threshold after this edit", {
      shop,
      orderID,
      editID,
      error: createResult.error,
    });
    return { skipped: true, reason: "not_enough_credit" };
  }
  if (!createResult.data) {
    return {
      skipped: true,
      reason: noOrderAndPrizeReason(createResult.message),
    };
  }

  const { remainingCredit, scopedSpentAmount } = createResult.data;

  const fullShopAmount = Number(order.subtotalPriceSet.shopMoney.amount);
  const fullPresentmentAmount = Number(
    order.subtotalPriceSet.presentmentMoney.amount,
  );
  // Charge 1.9% of the SCOPED amount only — same basis as the credit —
  // not the order's full subtotal.
  const chargeableShopAmount = scopedSpentAmount ?? fullShopAmount;
  const chargeablePresentmentAmount =
    fullShopAmount > 0
      ? fullPresentmentAmount * (chargeableShopAmount / fullShopAmount)
      : chargeableShopAmount;

  const { emailQueued, usageChargeId } = await finalizeOrderCreditGrant({
    context,
    orderID,
    orderNumber,
    spentAmount: Number(order.subtotalPriceSet.shopMoney.amount),
    editID,
    contactEmail: order.customer.defaultEmailAddress?.emailAddress,
    billingName: order.billingAddress?.name ?? order.customer.displayName,
    gameToken,
    hmac,
    subtotalShopMoney: {
      amount: chargeableShopAmount.toFixed(2),
      currencyCode: order.subtotalPriceSet.shopMoney.currencyCode,
    },
    subtotalPresentmentMoney: {
      amount: chargeablePresentmentAmount.toFixed(2),
      currencyCode: order.subtotalPriceSet.presentmentMoney.currencyCode,
    },
    alreadyExisted: false,
    remainingCredit,
  });

  log(ctx, "Fallback OrderAndPrize created from order-edit", {
    shop,
    orderID,
    editID,
    remainingCredit,
    emailQueued,
    usageChargeId,
  });

  return { created: true, remainingCredit, emailQueued, usageChargeId };
};

const createInternalTestOrder = async (shop: string, campaignId: number) => {
  const ctx = "order-and-prize.server.ts:createInternalTestOrder";
  log(ctx, "Creating internal test order", { shop, campaignId });
  const campaignData = await db.gamificationCampaign.findUnique({
    where: { id: campaignId, shop },
  });

  if (!campaignData) {
    log(ctx, "No campaign found for internal test order", { shop, campaignId });
    return null;
  }

  const fakeOrderID = BigInt(`9${Date.now()}`);
  const gameToken = crypto.randomUUID();
  const hmac = signGameToken(gameToken);

  // Fabricated spend, comfortably above the credit threshold so this
  // always yields at least one credit regardless of the campaign's
  // actual settings.
  const fakeSpend = (campaignData.creditPerAmount ?? 1) * 5;
  const credit = calculateCredit(
    fakeSpend,
    campaignData.creditPerAmount,
    campaignData.maxCredit,
  );

  log(ctx, "Internal test order details", {
    fakeOrderID,
    gameToken,
    hmac,
    credit,
    campaignId: campaignData.id,
  });

  const orderAndPrize = await db.orderAndPrize.create({
    data: {
      id: fakeOrderID,
      shop,
      orderNumber: BigInt(0),
      customerID: BigInt(0),
      gameToken,
      hmac,
      originalCredit: credit,
      remainingCredit: credit,
      creditUsage: 0,
      campaignSnapshot: buildCampaignSnapshot(
        campaignData,
      ) as unknown as Prisma.InputJsonValue,
      isInternalTest: true,
      campaign: { connect: { id: campaignData.id } },
    },
  });

  log(ctx, "Internal test order created:", {
    orderID: orderAndPrize.id,
    gameToken: orderAndPrize.gameToken,
    hmac: orderAndPrize.hmac,
    remainingCredit: orderAndPrize.remainingCredit,
  });

  return { gameToken, hmac, orderAndPrize };
};

export {
  createOrderAndPrize,
  createOrderAndPrizeFallback,
  createInternalTestOrder,
};
