import { log } from "app/utils/logger";
import { GER_ORDER_LINE_ITEMS, GET_ORDER } from "./query";
import { IOrder, ShopContext } from "app/definitions/types";
import { cache } from "redis/cache";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { addVariantsToOrder } from "app/api/shopify/shopify.server";
import { OrderStatus } from "redis/constants/enum";
import { HttpError } from "app/utils/error";
import db from "app/db.server";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { GetOrderLineItemsResponse, OrderLineItemNode } from "redis/types";

const getOrderByID = async (
  context: ShopContext,
  orderID: number,
): Promise<(IOrder & { note: string }) | null> => {
  const response = await fetch(
    `https://${context.shop}/admin/api/2025-10/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": context.accessToken,
      },
      body: JSON.stringify({
        query: GET_ORDER,
        variables: {
          id: `gid://shopify/Order/${orderID}`,
        },
      }),
    },
  );

  const body = await response.json();
  if (!response.ok || body.errors) {
    console.error("GraphQL error:", body.errors ?? body);
    throw new Error("Failed to fetch order from Shopify");
  }

  const { order } = body.data;

  if (!order) {
    return null;
  }

  const data = {
    id: order.id,
    orderNumber: Number(order.name.replace(/^#/, "")),
    spentAmount: Number(order.totalPriceSet.shopMoney.amount),
    refundAmount: Number(order.totalRefundedSet.shopMoney.amount),
    netAmount: Number(order.netPaymentSet.shopMoney.amount),
    customerName: order.customer.displayName,
    customerEmail: order.customer.defaultEmailAddress?.emailAddress,
    customerPhone: order.customer.defaultPhoneNumber?.phoneNumber,
    note: order.note,
  };

  return data as IOrder & { note: string };
};

const getOrderByIDCached = async (
  context: ShopContext,
  orderID: number,
): Promise<(IOrder & { note: string }) | null> => {
  // 1. Check Redis first
  const cached = await cache.order.get(context.shop, orderID);
  if (cached) {
    log("CACHE", "Order cache hit", { orderID });
    return cached;
  }

  // 2. Miss — fetch from Shopify
  const order = await getOrderByID(context, orderID);
  if (!order) return null;

  // 3. Store in Redis for next time
  await cache.order.set(context.shop, orderID, order);
  log("CACHE", "Order cached", { orderID });

  return order;
};

const addFreeProductsToOrder = async (
  context: ShopContext,
  orderID: number,
  productVariants: number[],
) => {
  try {
    const [response] = await resolveAll([
      addVariantsToOrder(
        context,
        orderID,
        productVariants,
        true,
        true,
        "Added free product for game reward",
      ),
    ]);
    if (response.error) throw new Error(response.error);

    return prepareSuccessResponse(
      response.data,
      `Free ${productVariants.length === 1 ? "Product" : "Products"} Added To Order Successfully`,
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      `Failed to Add Free ${productVariants.length === 1 ? "Product" : "Products"} To Order`,
    );
  }
};

const updateOrderStatus = async (
  context: ShopContext,
  orderID: number,
  status: OrderStatus.Refunded | OrderStatus.Cancelled,
) => {
  const ctx = "api/order.server.ts:updateOrderStatus";
  try {
    if (!context.shop) throw new HttpError("Unauthorized Access", 401);
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const result = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop: context.shop },
      include: { campaign: true },
    });

    log(ctx, "Loaded OrderAndPrize record", {
      shop: context.shop,
      orderID,
      status,
      found: !!result,
      currentRemainingCredit: result?.remainingCredit,
      currentOriginalCredit: result?.originalCredit,
      currentCreditUsage: result?.creditUsage,
      currentStatus: result?.status,
      creditPerAmount: result?.campaign?.creditPerAmount,
    });

    if (!result) {
      return prepareSuccessResponse(
        { skipped: true },
        "No credit-bearing order found for this ID — nothing to update",
      );
    }

    let remainingCredit = result.remainingCredit ?? 0;
    let newStatus: OrderStatus = status;

    if (status === OrderStatus.Cancelled) {
      remainingCredit = 0;
      log(ctx, "Order cancelled, zeroing remainingCredit", {
        shop: context.shop,
        orderID,
      });
    } else if (status === OrderStatus.Refunded) {
      const responseOrder = await getOrderByID(context, Number(result.id));

      log(ctx, "Fetched order from Shopify for refund recompute", {
        shop: context.shop,
        orderID,
        responseOrder,
      });

      if (!responseOrder) throw new Error("Failed to fetch order from Shopify");

      const { refundAmount, spentAmount, netAmount } = responseOrder as IOrder;

      log(ctx, "Refund amounts from Shopify", {
        shop: context.shop,
        orderID,
        refundAmount,
        spentAmount,
        netAmount,
      });

      if (result.campaign && refundAmount < spentAmount) {
        newStatus = OrderStatus.PartiallyRefunded;

        const { campaign, creditUsage } = result;
        const { creditPerAmount } = campaign;
        const newCredit = Math.max(Math.floor(netAmount / creditPerAmount), 0);
        remainingCredit = Math.max(newCredit - creditUsage, 0);

        log(ctx, "Recomputed credit on partial refund", {
          shop: context.shop,
          orderID,
          netAmount,
          creditPerAmount,
          creditUsage,
          newCredit,
          remainingCredit,
        });
      } else {
        remainingCredit = 0;
        log(ctx, "Full refund (or no campaign), zeroing remainingCredit", {
          shop: context.shop,
          orderID,
          refundAmount,
          spentAmount,
          hasCampaign: !!result.campaign,
        });
      }
    }

    const updated = await db.orderAndPrize.updateMany({
      where: {
        id: orderID,
        shop: context.shop,
        NOT: {
          status: OrderStatus.Cancelled,
        },
      },
      data: {
        remainingCredit,
        status: newStatus,
      },
    });

    log(ctx, "Updated Order", {
      shop: context.shop,
      orderID,
      updatedCount: updated.count,
      remainingCredit,
      newStatus,
    });

    if (updated.count === 0) {
      const current = await db.orderAndPrize.findUnique({
        where: { id: orderID, shop: context.shop },
      });

      return prepareSuccessResponse(
        {
          remainingCredit: current?.remainingCredit,
          status: current?.status,
        },
        "Skipped due to concurrent update",
      );
    }

    const updatedOrder = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop: context.shop },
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

const getOrderLineItemsByID = async (
  admin: AdminApiContext,
  orderGID: string,
): Promise<OrderLineItemNode[]> => {
  const response = await admin.graphql(GER_ORDER_LINE_ITEMS,
    { variables: { id: orderGID } },
  );
  const body: GetOrderLineItemsResponse = await response.json();
  return body.data?.order?.lineItems?.edges?.map((e) => e.node) ?? [];
};

export {
  getOrderByID,
  addFreeProductsToOrder,
  getOrderByIDCached,
  updateOrderStatus,
  getOrderLineItemsByID,
};
