import { log } from "app/utils/logger";
import { GET_ORDER } from "./query";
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
import { IScopedLineItemSnapshot } from "redis/utils/scoped-credit";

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

  const lineItems = (order.lineItems?.edges ?? []).map(
    (edge: {
      node: {
        id: string;
        discountedTotalSet: { shopMoney: { amount: string } };
        variant: { id: string } | null;
        product: {
          id: string;
          collections: { edges: { node: { id: string } }[] };
        } | null;
      };
    }) => ({
      lineItemID: edge.node.id,
      productID: edge.node.product?.id ?? "",
      variantID: edge.node.variant?.id ?? null,
      amount: Number(edge.node.discountedTotalSet.shopMoney.amount),
      collectionIDs: (edge.node.product?.collections.edges ?? []).map(
        (c) => c.node.id,
      ),
    }),
  );

  const refundedByLineItem = new Map<string, number>();
  for (const refundEdge of order.refunds?.edges ?? []) {
    for (const lineItemEdge of refundEdge.node.refundLineItems?.edges ?? []) {
      const lineItemID = lineItemEdge.node.lineItem.id;
      const amount = Number(lineItemEdge.node.subtotalSet.shopMoney.amount);
      refundedByLineItem.set(
        lineItemID,
        (refundedByLineItem.get(lineItemID) ?? 0) + amount,
      );
    }
  }
  const refundedLineItems = Array.from(
    refundedByLineItem,
    ([lineItemID, refundedAmount]) => ({ lineItemID, refundedAmount }),
  );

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
    lineItems,
    refundedLineItems,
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
  try {
    if (!context.shop) throw new HttpError("Unauthorized Access", 401);
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const result = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop: context.shop },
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
      const { campaign, creditUsage, scopedLineItems } = result;

      if (campaign && scopedLineItems) {
        // New orders: recompute from the frozen snapshot + per-line-item refund data
        const responseOrder = await getOrderByID(context, Number(result.id));
        const { refundedLineItems } = responseOrder as IOrder;
        const refundedByLineItem = new Map(
          refundedLineItems.map((r) => [r.lineItemID, r.refundedAmount]),
        );

        const remainingScopedAmount = (
          scopedLineItems as IScopedLineItemSnapshot[]
        ).reduce((sum, item) => {
          const refunded = refundedByLineItem.get(item.lineItemID) ?? 0;
          return sum + Math.max(item.amount - refunded, 0);
        }, 0);

        if (remainingScopedAmount > 0) {
          newStatus = OrderStatus.PartiallyRefunded;
          const { creditPerAmount } = campaign;
          const newCredit = Math.max(
            Math.floor(remainingScopedAmount / creditPerAmount),
            0,
          );
          remainingCredit = Math.max(newCredit - creditUsage, 0);
        } else {
          remainingCredit = 0;
        }
      } else {
        // Legacy orders (placed before this feature): unchanged
        const responseOrder = await getOrderByID(context, Number(result.id));
        const { refundAmount, spentAmount, netAmount } = responseOrder as IOrder;
        if (campaign && refundAmount < spentAmount) {
          newStatus = OrderStatus.PartiallyRefunded;
          const { creditPerAmount } = campaign;
          const newCredit = Math.max(Math.floor(netAmount / creditPerAmount), 0);
          remainingCredit = Math.max(newCredit - creditUsage, 0);
        } else {
          remainingCredit = 0;
        }
      }
    }

    const updated = await db.orderAndPrize.updateMany({
      where: {
        id: orderID,
        shop: context.shop,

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

    // ✅ Fetch updated row (since updateMany doesn't return it)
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

export { getOrderByID, addFreeProductsToOrder, getOrderByIDCached, updateOrderStatus };
