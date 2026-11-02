import { log } from "app/utils/logger";
import { GER_ORDER_LINE_ITEMS, GET_ORDER } from "./query";
import { IOrder, IShopifyPriceSet, ShopContext } from "app/definitions/types";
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
import {
  computeOrderLevelRefund,
  computeScopedRefund,
  IScopedLineItemSnapshot,
} from "redis/utils/scoped-credit";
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

  const refunds = order.refunds ?? [];

  // Metric: Per-line-item refund data
  // Usage: For SPECIFIC scope, we must know WHICH product
  // a refund applies to.
  const refundedLineItems = refunds.flatMap(
    (refund: {
      refundLineItems: {
        edges: {
          node: {
            lineItem: { id: string };
            subtotalSet: IShopifyPriceSet;
          };
        }[];
      };
    }) =>
      (refund.refundLineItems?.edges ?? []).map(
        (edge: {
          node: { lineItem: { id: string }; subtotalSet: IShopifyPriceSet };
        }) => ({
          lineItemID: edge.node.lineItem.id,
          refundedAmount: Number(edge.node.subtotalSet.shopMoney.amount),
        }),
      ),
  );

  // Metric: Product-only refund total
  // Usage: For ALL scope, regardless of whether the refund was itemized
  // or entered as a flat amount, since we need to know how much refund
  // came from product value only.
  const refundedProductAmount = refunds.reduce(
    (
      sum: number,
      refund: {
        totalRefundedSet: IShopifyPriceSet;
        refundShippingLines: {
          edges: { node: { subtotalAmountSet: IShopifyPriceSet } }[];
        };
      },
    ) => {
      const refundTotal = Number(
        refund.totalRefundedSet?.shopMoney?.amount ?? 0,
      );
      const refundShipping = (refund.refundShippingLines?.edges ?? []).reduce(
        (s: number, edge: { node: { subtotalAmountSet: IShopifyPriceSet } }) =>
          s + Number(edge.node.subtotalAmountSet?.shopMoney?.amount ?? 0),
        0,
      );
      return sum + Math.max(refundTotal - refundShipping, 0);
    },
    0,
  );

  const data = {
    id: order.id,
    orderNumber: Number(order.name.replace(/^#/, "")),
    spentAmount: Number(order.totalPriceSet.shopMoney.amount),
    refundAmount: Number(order.totalRefundedSet.shopMoney.amount),
    refundedProductAmount,
    subtotalAmount: Number(order.subtotalPriceSet.shopMoney.amount),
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
  const ctx = "api/order.server.ts:updateOrderStatus";
  try {
    if (!context.shop) throw new HttpError("Unauthorized Access", 401);
    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const result = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop: context.shop },
      include: { campaign: true },
    });

    if (!result) {
      log(
        ctx,
        "No credit-bearing order found for this ID — nothing to update",
        {
          shop: context.shop,
          orderID,
          skipped: true,
        },
      );
      return prepareSuccessResponse(
        { skipped: true },
        "No credit-bearing order found for this ID — nothing to update",
      );
    }

    log(ctx, "Loaded OrderAndPrize record", {
      shop: context.shop,
      orderID,
      status,
      currentRemainingCredit: result.remainingCredit,
      currentOriginalCredit: result.originalCredit,
      currentCreditUsage: result.creditUsage,
      currentStatus: result.status,
      campaignScopeType: result.campaign?.scopeType,
      creditPerAmount: result.campaign?.creditPerAmount,
    });

    let remainingCredit = result.remainingCredit ?? 0;
    let newStatus: OrderStatus = status;

    if (status === OrderStatus.Cancelled) {
      // Cancellation always zeroes credit outright — no partial-credit
      // concept for a cancelled order, unlike a refund.
      remainingCredit = 0;
      log(ctx, "Order cancelled, zeroing remainingCredit", {
        shop: context.shop,
        orderID,
      });
    } else if (status === OrderStatus.Refunded) {
      const { campaign, creditUsage, scopedLineItems } = result;

      if (!campaign) {
        // No campaign on this row at all (e.g. the campaign was deleted
        // after the order earned credit) — nothing to recompute against,
        // so treat it the same as a full refund.
        remainingCredit = 0;
        log(ctx, "No campaign on this row, zeroing remainingCredit", {
          shop: context.shop,
          orderID,
        });
      } else {
        const responseOrder = await getOrderByID(context, Number(result.id));
        if (!responseOrder) {
          throw new Error("Failed to fetch order from Shopify");
        }

        const { refundAmount, spentAmount, refundedLineItems } =
          responseOrder as IOrder;

        // SPECIFIC scope with a scopedLineItems snapshot present means this
        // order's credit was originally computed per-product, so refunds
        // must also be matched per-product. 

        // Everything else (ALL scope, or a legacy pre-scoping order with no 
        // snapshot) uses order totals.
        const isScoped = campaign.scopeType === "SPECIFIC" && !!scopedLineItems;

        log(ctx, "Fetched order from Shopify for refund recompute", {
          shop: context.shop,
          orderID,
          isScoped,
          refundAmount,
          spentAmount,
        });

        if (isScoped) {
          const scopedSnapshot =
            scopedLineItems as unknown as IScopedLineItemSnapshot[];

          if (scopedSnapshot.length === 0) {
            // Nothing was ever scoped-in for this order
            remainingCredit = 0;
            log(
              ctx,
              "Scoped order has an empty scopedLineItems snapshot, zeroing remainingCredit",
              {
                shop: context.shop,
                orderID,
              },
            );
          } else {
            const scoped = computeScopedRefund(
              scopedSnapshot,
              refundedLineItems,
              campaign.creditPerAmount,
              creditUsage,
            );

            log(ctx, "Scoped refund recompute", {
              shop: context.shop,
              orderID,
              ...scoped,
              note: "refundedLineItems only reflects itemized refunds — amount-based refunds on scoped orders are not captured here.",
            });

            if (scoped.remainingScopedAmount > 0) {
              newStatus = OrderStatus.PartiallyRefunded;
              remainingCredit = scoped.remainingCredit;
            } else {
              remainingCredit = 0;
            }
          }
        } else {
          if (refundAmount < spentAmount) {
            newStatus = OrderStatus.PartiallyRefunded;
            const orderLevel = computeOrderLevelRefund(
              responseOrder as IOrder,
              campaign.creditPerAmount,
              creditUsage,
            );
            remainingCredit = orderLevel.remainingCredit;

            log(
              ctx,
              "Order-level refund recompute (ALL scope / legacy, product value only, shipping excluded)",
              {
                shop: context.shop,
                orderID,
                refundAmount,
                spentAmount,
                ...orderLevel,
              },
            );
          } else {
            // refundAmount >= spentAmount means this was a full refund —
            // nothing left to credit for.
            remainingCredit = 0;
            log(ctx, "Full refund, zeroing remainingCredit", {
              shop: context.shop,
              orderID,
              refundAmount,
              spentAmount,
            });
          }
        }
      }
    }

    const updated = await db.orderAndPrize.updateMany({
      where: {
        id: orderID,
        shop: context.shop,
        NOT: { status: OrderStatus.Cancelled },
      },
      data: { remainingCredit, status: newStatus },
    });

    log(ctx, "Updated OrderAndPrize row", {
      shop: context.shop,
      orderID,
      updatedCount: updated.count,
      remainingCredit,
      newStatus,
    });

    if (updated.count === 0) {
      // Row existed but the update matched nothing because:
      // Case 1: It was cancelled concurrently
      // Case 2: Duplicate webhook delivery raced this one.
      const current = await db.orderAndPrize.findUnique({
        where: { id: orderID, shop: context.shop },
      });

      log(
        ctx,
        "Update matched 0 rows — likely concurrent update or cancellation, returning current state instead",
        {
          shop: context.shop,
          orderID,
          currentRemainingCredit: current?.remainingCredit,
          currentStatus: current?.status,
        },
      );

      return prepareSuccessResponse(
        { remainingCredit: current?.remainingCredit, status: current?.status },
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
  } catch (err) {
    if (err instanceof HttpError) {
      return prepareFailedResponse(err.message, null, err.status);
    }
    return prepareFailedResponse(err, "Failed to update order status");
  }
};

const getOrderLineItemsByID = async (
  admin: AdminApiContext,
  orderGID: string,
): Promise<OrderLineItemNode[]> => {
  const response = await admin.graphql(GER_ORDER_LINE_ITEMS, {
    variables: { id: orderGID },
  });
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
