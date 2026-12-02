import { Worker } from "bullmq";
import { unauthenticated } from "app/shopify.server";
import prisma from "app/db.server";
import { error, log } from "app/utils/logger";
import { getOrderAndPrizeByID } from "app/api";
import { redis } from "redis/client";
import { QUEUE_SUFFIX } from "redis/queue-env";
import {
  appUsageRecordCreate,
  appCreditCreate,
  createOrderAndPrizeFallback,
  getOrderLineItemsByID,
  resolveUsageLineItem,
} from "redis/api";
import { OrderEditJobData, OrderLineItemNode } from "redis/types";
import {
  getScopedLineItems,
  calculateScopedSpentAmount,
  IScopedLineItemSnapshot,
} from "redis/utils/scoped-credit";
import {
  calculateNetAmount,
  toIOrderLineItem,
} from "redis/utils/order-line-items";
import { resolveAll } from "redis/utils";
import { isWithinTrial } from "app/utils/billing.server";
import { convertCurrency } from "app/utils/currency";
import {
  checkActiveSubscription,
  hasActiveBillingCycle,
  reportUsageEvent,
} from "redis/api/shopify/billing.server";
import { USAGE_FEE_RATE } from "redis/utils/billing";
import { Prisma } from "@prisma/client";

// Per-unit price applied to just the quantity delta this specific edit
// introduced, rather than the line item's current full total — the full
// total double-counts any portion of this line that was already charged
// in a previous edit (e.g. a quantity bump on an item added earlier).
// Assumes originalTotalSet/discountedTotalSet correspond to the line's
// original `quantity`, which holds for both newly-added items (where
// delta === quantity, so this reduces to the full total, same as before)
// and quantity increases on pre-existing items.
function deltaAmount(
  item: OrderLineItemNode,
  delta: number,
  totalSet: "original" | "discounted",
  moneyField: "shopMoney" | "presentmentMoney" = "shopMoney",
): number {
  if (item.quantity <= 0) return 0;
  const set = totalSet === "original" ? item.originalTotalSet : item.discountedTotalSet;
  const total = Number(set?.[moneyField]?.amount ?? 0);
  const unitPrice = total / item.quantity;
  return unitPrice * delta;
}

export const orderEditWorker = new Worker<OrderEditJobData>(
  `order-edit${QUEUE_SUFFIX}`,
  async (job) => {
    const ctx = "worker/order-edit.worker.ts";
    const { shop, orderID, editID, appID, addedLineItems, removedLineItems } =
      job.data;

    log(ctx, "Processing order edit job", { shop, orderID, editID, appID });

    const { admin, session } = await unauthenticated.admin(shop);

    // Step 1 - Fetch the order's current state
    const orderGID = `gid://shopify/Order/${orderID}`;
    const allLineItems = await getOrderLineItemsByID(admin, orderGID);

    if (allLineItems.length === 0) {
      error(ctx, "Order not found or has no line items via GraphQL", {
        shop,
        orderID,
        editID,
      });
      return { error: "order_not_found" };
    }

    log(ctx, "All line items on order (for removal-amount lookup)", {
      shop,
      orderID,
      editID,
      items: allLineItems.map((i) => ({
        lineItemID: i.id,
        title: i.title,
        quantity: i.quantity,
        currentQuantity: i.currentQuantity,
        originalAmount: Number(i.originalTotalSet?.shopMoney?.amount ?? 0),
        discountedAmount: calculateNetAmount(i),
      })),
    });

    // Step 2 - Figure out what changed in this edit
    const addedDeltaByGID = new Map(
      addedLineItems.map((a) => [`gid://shopify/LineItem/${a.id}`, a.delta]),
    );
    const removedDeltaByGID = new Map(
      (removedLineItems ?? []).map((r) => [
        `gid://shopify/LineItem/${r.id}`,
        r.delta,
      ]),
    );

    const addedItems = allLineItems.filter((item) =>
      addedDeltaByGID.has(item.id),
    );
    const removedItems = allLineItems.filter((item) =>
      removedDeltaByGID.has(item.id),
    );

    // Meaning nothing changed
    if (addedItems.length === 0 && removedItems.length === 0) {
      log(
        ctx,
        "Neither added nor removed line item IDs found on order, skipping",
        {
          shop,
          orderID,
          editID,
          addedLineItems,
          removedLineItems,
        },
      );
      return { skipped: true };
    }

    // Used for the usage-fee charge below (billed once per edit, on the
    // incremental amount, since the original order amount was already
    // billed at order-creation time). NOT used for credit calculation —
    // see combinedAmount below for that.
    const creditableAdded = addedItems.filter(
      (item) =>
        deltaAmount(item, addedDeltaByGID.get(item.id)!, "discounted") > 0,
    );

    // Step 3 - Load the existing credit record for this order
    const orderAndPrizeResponse = await getOrderAndPrizeByID(
      shop,
      Number(orderID),
    );
    const orderAndPrizeResult = await orderAndPrizeResponse.json();

    if (orderAndPrizeResult.error) {
      if (orderAndPrizeResponse.status === 404) {
        log(
          ctx,
          "No existing OrderAndPrize record — order may not have qualified for credit at creation. Attempting fallback creation from the order's current (post-edit) state.",
          { shop, orderID, editID },
        );
        return await createOrderAndPrizeFallback({
          shop,
          orderID,
          editID,
          admin,
          accessToken: session.accessToken!,
          orderGID,
          allLineItems,
        });
      } else {
        error(ctx, orderAndPrizeResult.error);
        throw new Error(orderAndPrizeResult.error);
      }
    }

    if (!orderAndPrizeResult.data) {
      error(ctx, "OrderAndPrize response missing data", { shop, orderID });
      return { error: "no_order_and_prize_record" };
    }

    const {
      id: orderAndPrizeID,
      campaign,
      originalCredit,
      creditUsage,
      remainingCredit,
    } = orderAndPrizeResult.data;

    await prisma.orderAndPrize.update({
      where: { id: orderAndPrizeID },
      data: { pendingEditId: editID },
    });

    // Step 4 - Recalculate credit from the full current order
    const activeLineItems = allLineItems.filter(
      (item) => item.currentQuantity > 0,
    );

    let combinedAmount: number;
    let updatedScopedLineItems: IScopedLineItemSnapshot[] | undefined;

    // If scope = ALL PRODUCTS
    if (campaign.scopeType === "ALL") {
      combinedAmount = activeLineItems.reduce(
        (sum, i) => sum + calculateNetAmount(i),
        0,
      );

      log(ctx, "ALL scope — combined order total after edit", {
        shop,
        orderID,
        editID,
        combinedAmount,
      });
    } else {
      const activeForMatching = activeLineItems.map((i) =>
        toIOrderLineItem(i, calculateNetAmount(i)),
      );

      combinedAmount = calculateScopedSpentAmount(
        activeForMatching,
        campaign.scopeType,
        campaign.scopedResources,
      );

      // Snapshot = exactly the scoped items currently active on the order,
      // recomputed fresh each edit rather than merged incrementally, so it
      // can't drift out of sync across multiple edits.
      updatedScopedLineItems = getScopedLineItems(
        activeForMatching,
        campaign.scopeType,
        campaign.scopedResources,
      );

      log(ctx, "SPECIFIC scope — combined scoped total after edit", {
        shop,
        orderID,
        editID,
        combinedAmount,
        scopedItems: updatedScopedLineItems,
      });
    }

    const newCreditTotal = Math.floor(
      combinedAmount / campaign.creditPerAmount,
    );
    const creditDelta = newCreditTotal - originalCredit;

    // No change in credit after recomputing combined total
    if (creditDelta === 0) {
      log(ctx, "No change in credit after recomputing combined total", {
        shop,
        orderID,
        editID,
        combinedAmount,
        originalCredit,
      });
      return { skipped: true, reason: "no_credit_change" };
    }

    const updatedOriginalCredit = Math.max(originalCredit + creditDelta, 0);
    const updatedRemainingCredit = Math.max(
      updatedOriginalCredit - creditUsage,
      0,
    );

    log(ctx, "Recomputed credit after order edit", {
      shop,
      orderID,
      editID,
      combinedAmount,
      creditDelta,
      previousOriginalCredit: originalCredit,
      updatedOriginalCredit,
      previousRemainingCredit: remainingCredit,
      updatedRemainingCredit,
    });

    // Step 5 - Charge the usage fee for the upsell, or credit it back if
    // this edit net-removed value instead
    const existingEditCharges: Array<{
      editID: string;
      shopifyChargeId: string;
    }> = Array.isArray(orderAndPrizeResult.data.editUsageCharges)
      ? (orderAndPrizeResult.data.editUsageCharges as unknown as Array<{
          editID: string;
          shopifyChargeId: string;
        }>)
      : [];

    const existingEditCredits: Array<{
      editID: string;
      amount: number;
      currencyCode: string;
    }> = Array.isArray(orderAndPrizeResult.data.editUsageCredits)
      ? (orderAndPrizeResult.data.editUsageCredits as unknown as Array<{
          editID: string;
          amount: number;
          currencyCode: string;
        }>)
      : [];

    // Per-line-item outstanding charged value (base, shop currency) — caps
    // how much a removal can ever credit back, so we never refund a usage
    // fee for value that was never actually billed (e.g. an item added
    // during trial, or while the shop had no active subscription, both of
    // which silently skip charging without throwing).
    const existingChargedLineItems: Record<string, number> =
      orderAndPrizeResult.data.chargedLineItems &&
      typeof orderAndPrizeResult.data.chargedLineItems === "object"
        ? (orderAndPrizeResult.data.chargedLineItems as unknown as Record<
            string,
            number
          >)
        : {};
    const updatedChargedLineItems: Record<string, number> = {
      ...existingChargedLineItems,
    };

    const alreadyChargedForThisEdit = existingEditCharges.some(
      (c) => c.editID === editID,
    );
    const alreadyCreditedForThisEdit = existingEditCredits.some(
      (c) => c.editID === editID,
    );

    let updatedEditCharges = existingEditCharges;
    let updatedEditCredits = existingEditCredits;

    const netShopAmount =
      creditableAdded.reduce(
        (sum, i) =>
          sum + deltaAmount(i, addedDeltaByGID.get(i.id)!, "discounted"),
        0,
      ) -
      removedItems.reduce(
        (sum, i) =>
          sum + deltaAmount(i, removedDeltaByGID.get(i.id)!, "original"),
        0,
      );

    const netPresentmentAmount =
      creditableAdded.reduce(
        (sum, i) =>
          sum +
          deltaAmount(
            i,
            addedDeltaByGID.get(i.id)!,
            "discounted",
            "presentmentMoney",
          ),
        0,
      ) -
      removedItems.reduce(
        (sum, i) =>
          sum +
          deltaAmount(
            i,
            removedDeltaByGID.get(i.id)!,
            "original",
            "presentmentMoney",
          ),
        0,
      );

    const shopCurrencyCode =
      creditableAdded[0]?.discountedTotalSet?.shopMoney?.currencyCode ??
      removedItems[0]?.originalTotalSet?.shopMoney?.currencyCode;
    const presentmentCurrencyCode =
      creditableAdded[0]?.discountedTotalSet?.presentmentMoney?.currencyCode ??
      removedItems[0]?.originalTotalSet?.presentmentMoney?.currencyCode;

    if (
      creditDelta > 0 &&
      netShopAmount > 0 &&
      shopCurrencyCode &&
      presentmentCurrencyCode &&
      !alreadyChargedForThisEdit
    ) {
      const shopRecord = await prisma.shop.findUnique({
        where: { domain: shop },
        select: { trialEndsAt: true },
      });

      if (isWithinTrial(shopRecord?.trialEndsAt ?? null)) {
        log(
          ctx,
          "Shop is within free trial window, skipping upsell usage charge",
          { shop, orderID, editID, trialEndsAt: shopRecord?.trialEndsAt },
        );
      } else {
        const context = { shop, accessToken: session.accessToken! };
        const [resolveResponse] = await resolveAll([
          resolveUsageLineItem(context),
        ]);

        const usageLineItem = resolveResponse.error
          ? null
          : resolveResponse.data;
        let chargeID: string | undefined;
        let chargeAmountUSD: number | undefined;

        if (usageLineItem) {
          // Shop is still on the legacy Billing API subscription.
          const [chargeResponse] = await resolveAll([
            appUsageRecordCreate(
              context,
              {
                id: usageLineItem.id,
                currencyCode:
                  usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
              },
              {
                shopMoney: {
                  amount: netShopAmount.toFixed(2),
                  currencyCode: shopCurrencyCode,
                },
                presentmentMoney: {
                  amount: netPresentmentAmount.toFixed(2),
                  currencyCode: presentmentCurrencyCode,
                },
              },
              `[Order #${orderID} edit ${editID}] Upsell credit fee - 1.9% of ${netShopAmount.toFixed(2)} ${shopCurrencyCode}`,
            ),
          ]);

          if (chargeResponse.error) {
            // Nothing persisted yet — safe for BullMQ to retry the whole job.
            throw new Error(
              `Upsell usage charge failed: ${chargeResponse.error}`,
            );
          }
          chargeID = chargeResponse.data;
        } else {
          // No legacy subscription — shop should be on Shopify App Pricing instead.
          const hasAppPricingSubscription = await checkActiveSubscription(
            shop,
            session.accessToken!,
          );
          if (!hasAppPricingSubscription) {
            error(
              ctx,
              "No active usage subscription at upsell-charge time (neither legacy nor App Pricing)",
              { shop, orderID, editID },
            );
          } else {
            const isInTrial = !(await hasActiveBillingCycle(
              shop,
              session.accessToken!,
            ));

            if (isInTrial) {
              log(
                ctx,
                "Shop is within App Pricing trial (no active billing cycle), skipping upsell usage charge",
                { shop, orderID, editID },
              );
            } else {
              try {
                const result = await reportUsageEvent(
                  shop,
                  session.accessToken!,
                  orderID,
                  editID,
                  netShopAmount,
                  shopCurrencyCode,
                );
                chargeID = result.idempotencyKey;
                // Store the actual billed dollar amount (reported value ×
                // meter rate), not the raw reported value — see
                // finalize-order-edit.ts for why.
                chargeAmountUSD = result.usdAmount * USAGE_FEE_RATE;
              } catch (reportErr) {
                // Nothing persisted yet — safe for BullMQ to retry the whole job.
                throw new Error(
                  `Upsell usage charge failed: ${reportErr instanceof Error ? reportErr.message : reportErr}`,
                );
              }
            }
          }
        }

        if (chargeID) {
          updatedEditCharges = [
            ...existingEditCharges,
            {
              editID,
              shopifyChargeId: chargeID,
              ...(chargeAmountUSD !== undefined
                ? { amountUSD: chargeAmountUSD }
                : {}),
            },
          ];

          // Track exactly how much of each added item's value was actually
          // billed, so a later removal of these same items can only ever
          // credit back up to this amount — never more.
          for (const item of creditableAdded) {
            const addedValue = deltaAmount(
              item,
              addedDeltaByGID.get(item.id)!,
              "discounted",
            );
            if (addedValue > 0) {
              updatedChargedLineItems[item.id] =
                (updatedChargedLineItems[item.id] ?? 0) + addedValue;
            }
          }

          log(ctx, "Upsell usage charge created", {
            shop,
            orderID,
            editID,
            shopifyChargeId: chargeID,
            netShopAmount,
            billedAmountUSD: chargeAmountUSD,
          });
        }
      }
    } else if (
      creditDelta < 0 &&
      netShopAmount < 0 &&
      shopCurrencyCode &&
      !alreadyCreditedForThisEdit
    ) {
      // This edit net-removed more value than it added. Only credit back
      // what was actually charged for the specific items being removed —
      // cap each item's creditable value to what's tracked in
      // chargedLineItems, rather than assuming every removal corresponds
      // to a prior charge (it doesn't, if the addition happened during a
      // trial or while the shop had no active subscription at the time).
      let creditableRemovedAmount = 0;
      for (const item of removedItems) {
        const delta = removedDeltaByGID.get(item.id)!;
        const itemRemovedValue = deltaAmount(item, delta, "original");
        const trackedValue = updatedChargedLineItems[item.id] ?? 0;
        const creditableForItem = Math.max(
          0,
          Math.min(itemRemovedValue, trackedValue),
        );
        if (creditableForItem > 0) {
          creditableRemovedAmount += creditableForItem;
          const remaining = trackedValue - creditableForItem;
          if (remaining > 0.000001) {
            updatedChargedLineItems[item.id] = remaining;
          } else {
            delete updatedChargedLineItems[item.id];
          }
        }
      }

      if (creditableRemovedAmount <= 0) {
        log(
          ctx,
          "Removed value was never actually charged (trial, no active subscription, or other skip at addition time) — skipping credit-back entirely",
          { shop, orderID, editID },
        );
      } else {
        const context = { shop, accessToken: session.accessToken! };

        const [resolveResponse] = await resolveAll([
          resolveUsageLineItem(context),
        ]);
        let creditCurrencyCode = resolveResponse.data
          ? resolveResponse.data.plan.pricingDetails.cappedAmount.currencyCode
          : null;

        if (!creditCurrencyCode) {
          const hasAppPricingSubscription = await checkActiveSubscription(
            shop,
            session.accessToken!,
          );
          if (hasAppPricingSubscription) creditCurrencyCode = "USD";
        }

        if (!creditCurrencyCode) {
          log(
            ctx,
            "Could not resolve usage line item / currency (neither legacy nor App Pricing) — edit credit skipped",
            { shop, orderID, editID },
          );
        } else {
          try {
            let creditAmount = creditableRemovedAmount * USAGE_FEE_RATE;
            if (creditCurrencyCode !== shopCurrencyCode) {
              creditAmount = await convertCurrency(
                creditAmount,
                shopCurrencyCode,
                creditCurrencyCode,
              );
            }

            await appCreditCreate(
              context,
              `[Order #${orderID} edit ${editID}] Upsell removal credit - 1.9% of ${creditableRemovedAmount.toFixed(2)} ${shopCurrencyCode}`,
              creditAmount,
              creditCurrencyCode,
            );

            updatedEditCredits = [
              ...existingEditCredits,
              { editID, amount: creditAmount, currencyCode: creditCurrencyCode },
            ];

            log(ctx, "Upsell removal credit issued", {
              shop,
              orderID,
              editID,
              creditAmount,
              creditableRemovedAmount,
              currencyCode: creditCurrencyCode,
            });
          } catch (creditErr) {
            error(ctx, "Failed to issue upsell removal credit", {
              shop,
              orderID,
              editID,
              error: creditErr,
            });
          }
        }
      }
    } else if (alreadyChargedForThisEdit || alreadyCreditedForThisEdit) {
      log(ctx, "Upsell already charged/credited for this edit, skipping", {
        shop,
        orderID,
        editID,
      });
    }

    // Step 6 - Persist everything in ONE WRITE, under a row lock,
    // re-reading creditUsage fresh
    await prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ creditUsage: number }[]>`
        SELECT "creditUsage" FROM "OrderAndPrize" WHERE id = ${orderAndPrizeID} FOR UPDATE
      `;
      const freshRemainingCredit = Math.max(
        updatedOriginalCredit - locked.creditUsage,
        0,
      );
      await tx.orderAndPrize.update({
        where: { id: orderAndPrizeID },
        data: {
          originalCredit: updatedOriginalCredit,
          remainingCredit: freshRemainingCredit,
          editUsageCharges: updatedEditCharges,
          editUsageCredits: updatedEditCredits,
          chargedLineItems: updatedChargedLineItems as unknown as Prisma.InputJsonValue,
          pendingEditId: null,
          ...(updatedScopedLineItems !== undefined
            ? { scopedLineItems: updatedScopedLineItems as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });
    });

    log(ctx, "Order credit updated after order edit", {
      shop,
      orderID,
      editID,
      updatedRemainingCredit,
    });

    return { updatedOriginalCredit, updatedRemainingCredit };
  },
  { connection: redis, concurrency: 5 },
);