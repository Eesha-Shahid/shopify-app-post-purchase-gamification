import { log } from "app/utils/logger";
import { GET_ORDER_LINE_ITEMS, GET_ORDER } from "./query";
import {
  IOrder,
  IShopifyPriceSet,
  IShopifyRefund,
  ShopContext,
} from "app/definitions/types";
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
  calculateCredit,
  computeOrderLevelRefund,
  computeScopedRefund,
  getSnapshotMaxCredit,
  IScopedLineItemSnapshot,
  roundToCents,
} from "redis/utils/scoped-credit";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { GetOrderLineItemsResponse, OrderLineItemNode } from "redis/types";
import {
  appCreditCreate,
  checkActiveSubscription,
  getUsageRecordAmounts,
  resolveUsageLineItem,
  wereAppEventsChargesBilled,
} from "./billing.server";
import { convertCurrency } from "app/utils/currency";
import { USAGE_FEE_RATE } from "redis/utils/billing";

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
  if (!response.ok) {
    console.error("GraphQL request failed:", body.errors ?? body);
    throw new Error(
      `Failed to fetch order ${orderID} from Shopify (HTTP ${response.status})`,
    );
  }

  const { order } = body.data ?? {};

  // Shopify returns partial data alongside field-level errors — e.g. a
  // Protected Customer Data field this app isn't approved for, such as
  // customer.defaultPhoneNumber (see shopify.dev/docs/apps/launch/billing/
  // protected-customer-data). That field comes back null, but the rest of
  // the order is still valid and shouldn't be thrown away over it. Only
  // treat it as fatal if there's no order data left to fall back on.
  if (body.errors?.length) {
    if (order) {
      console.warn(
        `GraphQL returned partial data for order ${orderID} (shop ${context.shop}):`,
        body.errors,
      );
    } else {
      console.error("GraphQL error:", body.errors);
      throw new Error(
        `Failed to fetch order ${orderID} from Shopify: ${body.errors
          .map((e: { message: string }) => e.message)
          .join("; ")}`,
      );
    }
  }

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

  // A refund whose money was routed entirely back onto the gift card
  // balance (rather than to the customer's original payment method) was
  // never billed or credited to begin with, so it's ignored completely —
  // it must never contribute to refundedProductAmount/refundedLineItems.
  const wentToGiftCard = (refund: IShopifyRefund) =>
    (refund.transactions?.edges ?? []).some(
      (e) => e.node.gateway === "gift_card" && e.node.status === "SUCCESS",
    );

  // Metric: Per-line-item refund data
  // Usage: For SPECIFIC scope, we must know WHICH product a refund
  // applies to. Counted regardless of which gateway the refund settled
  // through (card or gift card) — Shopify's own "Refunded Amount" counts
  // it either way, so credit should too.
  const refundedLineItems = refunds.flatMap((refund: IShopifyRefund) =>
    (refund.refundLineItems?.edges ?? []).map(
      (edge: {
        node: { lineItem: { id: string }; subtotalSet: IShopifyPriceSet };
      }) => ({
        lineItemID: edge.node.lineItem.id,
        refundedAmount: Number(edge.node.subtotalSet.shopMoney.amount),
      }),
    ),
  );

  // Per-refund shipping total — shared by refundedProductAmount (cumulative,
  // below) and the per-refund merchandiseAmount on each IOrderRefund (used
  // for the 1.9% app-credit calc, which must exclude shipping/tax since the
  // usage fee was never charged against shipping in the first place).
  const getRefundShipping = (refund: IShopifyRefund) =>
    (refund.refundShippingLines?.edges ?? []).reduce(
      (s: number, edge: { node: { subtotalAmountSet: IShopifyPriceSet } }) =>
        s + Number(edge.node.subtotalAmountSet?.shopMoney?.amount ?? 0),
      0,
    );

  const getMerchandiseAmount = (refund: IShopifyRefund) =>
    (refund.refundLineItems?.edges ?? []).reduce(
      (sum: number, edge: { node: { subtotalSet: IShopifyPriceSet } }) =>
        sum + Number(edge.node.subtotalSet?.shopMoney?.amount ?? 0),
      0,
    );

  const getRefundLineItems = (refund: IShopifyRefund) =>
    (refund.refundLineItems?.edges ?? []).map(
      (edge: {
        node: { lineItem: { id: string }; subtotalSet: IShopifyPriceSet };
      }) => ({
        lineItemID: edge.node.lineItem.id,
        refundedAmount: Number(edge.node.subtotalSet.shopMoney.amount),
      }),
    );

  // The merchant-typed "Refund amount" field (not tied to any line item or
  // shipping) shows up as its own OrderAdjustment, with amountSet already
  // excluding both shipping (tracked separately via refundShippingLines)
  // and tax (tracked separately via taxAmountSet on the adjustment) — the
  // one reliable way to credit back a non-itemized refund without
  // accidentally including shipping/tax.
  const getOrderAdjustmentAmount = (refund: IShopifyRefund) =>
    (refund.orderAdjustments?.edges ?? []).reduce(
      (sum: number, edge: { node: { amountSet: IShopifyPriceSet } }) =>
        sum + Number(edge.node.amountSet?.shopMoney?.amount ?? 0),
      0,
    );

  // Metric: Product-only refund total
  // Usage: For ALL scope, regardless of whether the refund was itemized
  // or entered as a flat amount, since we need to know how much refund
  // came from product value only. Counted regardless of gateway, same
  // reasoning as refundedLineItems above.
  const refundedProductAmount = refunds.reduce(
    (sum: number, refund: IShopifyRefund) => {
      const refundTotal = Number(
        refund.totalRefundedSet?.shopMoney?.amount ?? 0,
      );
      const refundShipping = getRefundShipping(refund);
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
    // customerPhone: order.customer.defaultPhoneNumber?.phoneNumber,
    currencyCode:
      order.netPaymentSet?.shopMoney?.currencyCode ??
      order.totalRefundedSet?.shopMoney?.currencyCode ??
      "USD",
    refunds: refunds.map((r: IShopifyRefund) => ({
      id: r.id,
      amount: parseFloat(r.totalRefundedSet?.shopMoney?.amount ?? "0"),
      merchandiseAmount: getMerchandiseAmount(r),
      refundLineItems: getRefundLineItems(r),
      orderAdjustmentAmount: getOrderAdjustmentAmount(r),
      wentToGiftCard: wentToGiftCard(r),
    })),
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
  refundID?: string,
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
        { skipped: true, reason: "no_order_record" },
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

    // Credits already issued for this order so far (via earlier partial
    // refunds, or a previous attempt at this same cancellation/refund).
    // Used both for idempotency (don't credit the same refundID twice)
    // and to avoid double-crediting on cancellation (see below).
    const alreadyCredited: Array<{ refundID: string; amount: number }> =
      Array.isArray(result.refundAppCredits)
        ? (result.refundAppCredits as unknown as Array<{
            refundID: string;
            amount: number;
          }>)
        : [];

    // Usage charges recorded on this order. A charge with amountUSD came
    // from App Events (reportUsageEvent); one without is a legacy
    // AppUsageRecord (Billing API), which this check leaves alone.
    type EditUsageCharge = {
      editID: string;
      shopifyChargeId: string;
      amountUSD?: number;
    };
    const editCharges =
      (result.editUsageCharges as unknown as EditUsageCharge[]) ?? [];
    const hasAppEventsCharge =
      result.usageChargeAmountUSD != null ||
      editCharges.some((c) => c.amountUSD != null);
    const hasLegacyCharge =
      (result.usageChargeId != null && result.usageChargeAmountUSD == null) ||
      editCharges.some((c) => c.amountUSD == null);

    // App Events charges recorded before #136 may never have been billed
    // (Free plan or trial), and crediting those back gives the merchant free
    // credit. Only orders from before that fix need a lookup.
    let appEventsChargesBilled = true;
    if (hasAppEventsCharge) {
      const check = await wereAppEventsChargesBilled(
        context.shop,
        context.accessToken!,
        result.createdAt,
      );
      appEventsChargesBilled = check.billed;
      if (!check.billed) {
        log(
          ctx,
          "Usage charge on this order was recorded but never billed — no app credit will be issued for it",
          {
            shop: context.shop,
            orderID,
            orderCreatedAt: result.createdAt,
            reason: check.reason,
          },
        );
      }
    }
    const hasBilledChargeOnOrder =
      hasLegacyCharge || (hasAppEventsCharge && appEventsChargesBilled);

    // Resolved once up front since both branches below may need it —
    // either to tag the currency a credit amount is already in (cancellation)
    // or to convert into it (refund). This costs one Shopify API call per
    // webhook even when no credit ends up being issued; acceptable since
    // refund/cancel webhooks are low-volume, not a hot path.
    const [usageLineItemResponse] = await resolveAll([
      resolveUsageLineItem(context),
    ]);
    let usageLineItemCurrencyCode = usageLineItemResponse.data
      ? usageLineItemResponse.data.plan.pricingDetails.cappedAmount.currencyCode
      : null;

    if (!usageLineItemCurrencyCode) {
      // No legacy subscription — if the shop has moved to Shopify App
      // Pricing instead, credit back in USD, since App Events charges are
      // reported in USD for these shops.
      const hasAppPricingSubscription = await checkActiveSubscription(
        context.shop,
        context.accessToken!,
      );
      if (hasAppPricingSubscription) {
        usageLineItemCurrencyCode = "USD";
      }
    }

    if (!usageLineItemCurrencyCode) {
      log(
        ctx,
        "Could not resolve usage line item / currency (neither legacy nor App Pricing) — credit issuance will be skipped if needed",
        { shop: context.shop, orderID, error: usageLineItemResponse.error },
      );
    }

    // Credit intent decided in the branches below, actually issued only
    // after the status update further down has won the concurrency race.
    let creditIntent: {
      idempotencyKey: string;
      amount: number;
      currencyCode: string; // the currency `amount` is expressed in right now
      scopedBasisDelta?: number; // raw product-refund-dollar amount this credit covers (either scope), to add to scopedRefundCreditedBasis once the credit actually succeeds
    } | null = null;

    if (status === OrderStatus.Cancelled) {
      // Cancellation always zeroes credit outright — no partial-credit
      // concept for a cancelled order, unlike a refund.
      remainingCredit = 0;
      log(ctx, "Order cancelled, zeroing remainingCredit", {
        shop: context.shop,
        orderID,
      });

      // Credit back whatever usage charge for this order hasn't already
      // been credited via earlier partial-refund credits — otherwise a
      // refund-then-cancel sequence would double-credit the refunded part.
      // Charges we have a locally-stored USD amount for (App Events path)
      // are summed directly — Shopify has no read-back API for those.
      // Charges without one are assumed legacy (real AppUsageRecord IDs)
      // and looked up live, same as before.
      const legacyChargeIDs: string[] = [];
      let locallyTrackedTotal = 0;

      if (result.usageChargeId) {
        if (result.usageChargeAmountUSD != null) {
          // Left out when it was never billed (see appEventsChargesBilled).
          if (appEventsChargesBilled) {
            locallyTrackedTotal += result.usageChargeAmountUSD;
          }
        } else {
          legacyChargeIDs.push(result.usageChargeId);
        }
      }
      for (const c of editCharges) {
        if (!c.shopifyChargeId) continue;
        if (c.amountUSD != null) {
          if (appEventsChargesBilled) locallyTrackedTotal += c.amountUSD;
        } else {
          legacyChargeIDs.push(c.shopifyChargeId);
        }
      }

      if (
        (legacyChargeIDs.length > 0 || locallyTrackedTotal > 0) &&
        usageLineItemCurrencyCode
      ) {
        let totalUsageCharged = locallyTrackedTotal;

        if (legacyChargeIDs.length > 0) {
          const [amountsResponse] = await resolveAll([
            getUsageRecordAmounts(context, legacyChargeIDs),
          ]);

          if (amountsResponse.error) {
            log(
              ctx,
              "Failed to fetch legacy usage record amounts for cancellation credit, using locally-tracked total only",
              {
                shop: context.shop,
                orderID,
                error: amountsResponse.error,
              },
            );
          } else {
            // These amounts came back from AppUsageRecord objects, which are
            // already in the subscription's billing currency — same currency
            // appUsageRecordCreate charged them in. No conversion needed.
            totalUsageCharged += legacyChargeIDs.reduce(
              (sum, id) => sum + (amountsResponse.data[id] ?? 0),
              0,
            );
          }
        }

        const alreadyCreditedSoFar = alreadyCredited.reduce(
          (sum, c) => sum + (c.amount ?? 0),
          0,
        );
        const outstanding = Math.max(
          totalUsageCharged - alreadyCreditedSoFar,
          0,
        );

        if (outstanding > 0) {
          creditIntent = {
            idempotencyKey: `cancel-${orderID}`,
            amount: outstanding,
            currencyCode: usageLineItemCurrencyCode,
          };
        }
      } else if (legacyChargeIDs.length === 0 && locallyTrackedTotal === 0) {
        // Same as the refund case below: nothing was charged, so there's
        // nothing to credit back on cancellation.
        log(
          ctx,
          "No usage charge recorded for this order — no app credit issued for this cancellation",
          { shop: context.shop, orderID },
        );
      }
    } else if (status === OrderStatus.Refunded) {
      const { campaign, creditUsage, scopedLineItems } = result;
      const maxCredit = getSnapshotMaxCredit(result.campaignSnapshot);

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

        const {
          refundAmount,
          spentAmount,
          refundedLineItems,
          refundedProductAmount,
          refunds,
          currencyCode,
        } = responseOrder as IOrder;

        // Match this webhook's specific refund, rather than using the
        // order-level cumulative refundAmount — avoids overcrediting when
        // an order has multiple partial refunds.
        const matchedRefund = refundID
          ? refunds?.find((r) => r.id.endsWith(`/${refundID}`))
          : undefined;

        // SPECIFIC scope with a scopedLineItems snapshot present means this
        // order's credit was originally computed per-product, so refunds
        // must also be matched per-product. Everything else (ALL scope, or
        // a legacy pre-scoping order with no snapshot) uses order totals.
        const isScoped = campaign.scopeType === "SPECIFIC" && !!scopedLineItems;

        const scopedSnapshot = isScoped
          ? (scopedLineItems as unknown as IScopedLineItemSnapshot[])
          : [];

        // How much has actually been refunded to the customer so far,
        // cumulative across every refund on the order. Gift-card-routed
        // refunds never appear in refundedLineItems/refundedProductAmount
        // (excluded upstream in getOrderByID), so they naturally contribute
        // zero here — no separate gift-card check needed.
        //
        // Don't rely on matchedRefund's own refundLineItems alone — Shopify
        // can split one user-facing refund into two Refund objects: an
        // order-edit line-item removal creates a zero-money Refund carrying
        // the itemized link, while the actual payment refund carries the
        // money with no items of its own. Recomputing across the WHOLE
        // order's refund history avoids missing that link.
        const refundedToDate = isScoped
          ? (() => {
              const scopedLineItemIDs = new Set(
                scopedSnapshot.map((i) => i.lineItemID),
              );
              return (refundedLineItems ?? []).reduce(
                (sum, item) =>
                  scopedLineItemIDs.has(item.lineItemID)
                    ? sum + item.refundedAmount
                    : sum,
                0,
              );
            })()
          : refundedProductAmount;

        if (refundID && !matchedRefund) {
          log(
            ctx,
            "Refund ID from webhook not found in order's refunds list, skipping credit issuance",
            { shop: context.shop, orderID, refundID },
          );
        } else if (matchedRefund && hasBilledChargeOnOrder) {
          // Shared basis: how much product-refund value has already been
          // turned into app credit for this order so far (across every
          // prior refund), so we only ever credit the delta.
          const alreadyCreditedBasis = result.scopedRefundCreditedBasis ?? 0;
          const creditBasisAmount = Math.max(
            refundedToDate - alreadyCreditedBasis,
            0,
          );

          if (creditBasisAmount > 0) {
            creditIntent = {
              idempotencyKey: refundID!,
              amount: creditBasisAmount * USAGE_FEE_RATE,
              currencyCode,
              scopedBasisDelta: creditBasisAmount,
            };
          } else {
            log(
              ctx,
              "No creditable refund amount for this order (trial period, nothing refunded yet, or already fully credited) — skipping credit issuance",
              { shop: context.shop, orderID, refundID, isScoped },
            );
          }
        } else if (!hasBilledChargeOnOrder) {
          // No billed usage charge on this order: none was recorded (placed
          // during a trial, on a plan without a usage meter, or with no
          // subscription at charge time), or the one recorded before #136
          // was never billed. Either way there's no fee to give back.
          log(
            ctx,
            "No billed usage charge on this order — no app credit issued for this refund",
            { shop: context.shop, orderID, refundID },
          );
        }

        log(ctx, "Fetched order from Shopify for refund recompute", {
          shop: context.shop,
          orderID,
          isScoped,
          refundAmount,
          spentAmount,
        });

        if (result.creditBasisAmount == null) {
          // Legacy order, created before creditBasisAmount existed — keep
          // the old recompute-from-original-prices behavior so in-flight
          // orders aren't disrupted by the migration.
          if (isScoped) {
            if (scopedSnapshot.length === 0) {
              // Nothing was ever scoped-in for this order
              remainingCredit = 0;
              log(
                ctx,
                "Scoped order has an empty scopedLineItems snapshot, zeroing remainingCredit",
                { shop: context.shop, orderID },
              );
            } else {
              const scoped = computeScopedRefund(
                scopedSnapshot,
                refundedLineItems,
                campaign.creditPerAmount,
                creditUsage,
                maxCredit,
              );

              log(ctx, "Scoped refund recompute (legacy order)", {
                shop: context.shop,
                orderID,
                ...scoped,
              });

              if (scoped.remainingScopedAmount > 0) {
                newStatus = OrderStatus.PartiallyRefunded;
                remainingCredit = scoped.remainingCredit;
              } else {
                remainingCredit = 0;
              }
            }
          } else if (refundAmount < spentAmount) {
            newStatus = OrderStatus.PartiallyRefunded;
            const orderLevel = computeOrderLevelRefund(
              responseOrder as IOrder,
              campaign.creditPerAmount,
              creditUsage,
              maxCredit,
            );
            remainingCredit = orderLevel.remainingCredit;

            log(ctx, "Order-level refund recompute (legacy order)", {
              shop: context.shop,
              orderID,
              refundAmount,
              spentAmount,
              ...orderLevel,
            });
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
        } else {
          // Direct subtraction from the gift-card-adjusted basis stored at
          // creation. A gift-card reversal contributes 0 to refundedToDate,
          // so remainingCredit is left untouched automatically — no
          // special-casing needed.
          const remainingBasis = roundToCents(
            Math.max(result.creditBasisAmount - refundedToDate, 0),
          );
          const newCredit = calculateCredit(
            remainingBasis,
            campaign.creditPerAmount,
            maxCredit,
          );

          if (remainingBasis > 0) {
            newStatus = OrderStatus.PartiallyRefunded;
          }
          remainingCredit = Math.max(newCredit - creditUsage, 0);

          log(ctx, "Refund recompute (direct basis subtraction)", {
            shop: context.shop,
            orderID,
            creditBasisAtCreation: result.creditBasisAmount,
            refundedToDate,
            remainingBasis,
            newCredit,
            remainingCredit,
          });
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

    // Issue the credit now that the status update above has actually won
    // the race (updated.count > 0) — avoids crediting on a write that got
    // superseded by a concurrent/duplicate delivery.
    if (
      creditIntent &&
      usageLineItemCurrencyCode &&
      !alreadyCredited.some((c) => c.refundID === creditIntent!.idempotencyKey)
    ) {
      try {
        let creditAmount = creditIntent.amount;
        let conversionNote = "";

        if (creditIntent.currencyCode !== usageLineItemCurrencyCode) {
          // Same conversion pattern as appUsageRecordCreate: the credit
          // must be issued in the subscription's billing currency, not
          // whatever currency the triggering amount happened to be in.
          const rawAmount = creditIntent.amount;
          creditAmount = await convertCurrency(
            rawAmount,
            creditIntent.currencyCode,
            usageLineItemCurrencyCode,
          );
          conversionNote = ` (converted from ${rawAmount} ${creditIntent.currencyCode})`;
        }

        await appCreditCreate(
          context,
          `Refund credit for order ${orderID}${conversionNote}`,
          creditAmount,
          usageLineItemCurrencyCode,
        );

        await db.orderAndPrize.update({
          where: { id: orderID, shop: context.shop },
          data: {
            refundAppCredits: [
              ...alreadyCredited,
              { refundID: creditIntent.idempotencyKey, amount: creditAmount },
            ],
            ...(creditIntent.scopedBasisDelta
              ? {
                  scopedRefundCreditedBasis:
                    (result.scopedRefundCreditedBasis ?? 0) +
                    creditIntent.scopedBasisDelta,
                }
              : {}),
          },
        });

        log(ctx, "Issued app credit", {
          shop: context.shop,
          orderID,
          idempotencyKey: creditIntent.idempotencyKey,
          creditAmount,
          currencyCode: usageLineItemCurrencyCode,
        });
      } catch (creditErr) {
        // Don't let a credit-issuance failure fail the whole status update —
        // log it so it can be retried/investigated separately.
        log(ctx, "Failed to issue app credit", {
          shop: context.shop,
          orderID,
          creditIntent,
          error: creditErr,
        });
      }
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
): Promise<{ lineItems: OrderLineItemNode[]; totalOutstanding: number }> => {
  const response = await admin.graphql(GET_ORDER_LINE_ITEMS, {
    variables: { id: orderGID },
  });
  const body: GetOrderLineItemsResponse = await response.json();
  return {
    lineItems: body.data?.order?.lineItems?.edges?.map((e) => e.node) ?? [],
    totalOutstanding: Number(
      body.data?.order?.totalOutstandingSet?.shopMoney?.amount ?? 0,
    ),
  };
};

export {
  getOrderByID,
  addFreeProductsToOrder,
  getOrderByIDCached,
  updateOrderStatus,
  getOrderLineItemsByID,
};
