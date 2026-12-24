import { log } from "app/utils/logger";
import { IOrderLineItem, IScopedResource } from "app/definitions/types";
import {
  calculateCredit,
  computeScopedRefund,
  getScopedLineItems,
  IScopedLineItemSnapshot,
  roundToCents,
} from "redis/utils/scoped-credit";
import { PendingEditAddition } from "redis/types";
import { chargeUsageFee } from "./charge-usage-fee";
import { getOrderByID } from "redis/api";

interface SettlePendingAdditionsParams {
  shop: string;
  accessToken: string;
  orderID: string;
  orderAndPrizeID: bigint;
  editID: string;
  additions: PendingEditAddition[];
  campaign: {
    scopeType: "ALL" | "SPECIFIC";
    scopedResources: IScopedResource[] | null | undefined;
    creditPerAmount: number;
  };
  existingScopedLineItems: IScopedLineItemSnapshot[];
  existingCreditBasisAmount: number | null;
  existingEditCharges: Array<{
    editID: string;
    shopifyChargeId: string;
    amountUSD?: number;
  }>;
  originalCredit: number;
  creditUsage: number;
  maxCredit?: number | null;
  remainingPendingAdditions: PendingEditAddition[];
}

export async function settlePendingAdditionsForEdit(
  params: SettlePendingAdditionsParams,
) {
  const ctx = "utils/settle-edit-addition.ts";
  const {
    shop,
    accessToken,
    orderID,
    editID,
    additions,
    campaign,
    existingScopedLineItems,
    existingCreditBasisAmount,
    existingEditCharges,
    originalCredit,
    creditUsage,
    maxCredit,
    remainingPendingAdditions,
  } = params;

  const totalShopAmount = additions.reduce((s, a) => s + a.amountShop, 0);
  const totalPresentmentAmount = additions.reduce(
    (s, a) => s + a.amountPresentment,
    0,
  );
  const shopCurrencyCode = additions[0].shopCurrencyCode;
  const presentmentCurrencyCode = additions[0].presentmentCurrencyCode;

  const asIOrderLineItems: IOrderLineItem[] = additions.map((a) => ({
    lineItemID: a.lineItemID,
    productID: a.productID,
    variantID: a.variantID,
    collectionIDs: a.collectionIDs,
    amount: a.amountShop,
  }));
  const newScopedEntries = getScopedLineItems(
    asIOrderLineItems,
    campaign.scopeType,
    campaign.scopedResources,
  );

  // Merge by lineItemID rather than concatenating — an edit can add more
  // of a line item that's already in the scoped snapshot (e.g. a quantity
  // increase), and keeping two separate entries for the same lineItemID
  // breaks computeScopedRefund: it subtracts that line item's FULL
  // refunded total from every matching entry independently, so refunding
  // just one unit zeroes out credit for units that were never refunded.
  const scopedByLineItem = new Map<string, IScopedLineItemSnapshot>(
    existingScopedLineItems.map((item) => [item.lineItemID, { ...item }]),
  );
  for (const entry of newScopedEntries) {
    const existing = scopedByLineItem.get(entry.lineItemID);
    if (existing) {
      existing.amount += entry.amount;
    } else {
      scopedByLineItem.set(entry.lineItemID, { ...entry });
    }
  }
  const updatedScopedLineItems = Array.from(scopedByLineItem.values());

  // Refunds don't shrink this snapshot — they're tracked separately via
  // Shopify's own refund data, fetched fresh here since neither caller has
  // it. Needed only for remainingCredit below (the customer's actual
  // playable balance) — originalCredit stays gross/refund-unaware, since
  // it feeds the "Total Game Credits Issued" dashboard metric in
  // analytics.server.ts, which should never shrink after a refund.
  const orderForRefunds = await getOrderByID(
    { shop, accessToken },
    Number(orderID),
  );
  if (!orderForRefunds) {
    log(
      ctx,
      "Could not fetch order for refund-aware credit recompute, proceeding as if no refunds exist",
      {
        shop,
        orderID,
        editID,
      },
    );
  }

  // Charge 1.9% of the SCOPED portion only — same basis as the credit —
  // not every added item regardless of scope.
  const scopedShopAmount = newScopedEntries.reduce(
    (sum, i) => sum + i.amount,
    0,
  );
  const scopedPresentmentAmount =
    totalShopAmount > 0
      ? totalPresentmentAmount * (scopedShopAmount / totalShopAmount)
      : 0;

  let updatedEditCharges = existingEditCharges;

  if (scopedShopAmount > 0) {
    const chargeResult = await chargeUsageFee({
      shop,
      accessToken,
      orderID,
      editID,
      shopAmount: scopedShopAmount,
      presentmentAmount: scopedPresentmentAmount,
      shopCurrencyCode,
      presentmentCurrencyCode,
      description: `[Order #${orderID} edit ${editID}] Upsell credit fee - 1.9% of ${scopedShopAmount.toFixed(2)} ${shopCurrencyCode}`,
    });

    updatedEditCharges = chargeResult.chargeID
      ? [
          ...existingEditCharges,
          {
            editID,
            shopifyChargeId: chargeResult.chargeID,
            ...(chargeResult.chargeAmountUSD !== undefined
              ? { amountUSD: chargeResult.chargeAmountUSD }
              : {}),
          },
        ]
      : existingEditCharges;

    log(ctx, "Charged usage fee for scoped portion of settled additions", {
      shop,
      orderID,
      editID,
      totalShopAmount,
      scopedShopAmount,
      chargeID: chargeResult.chargeID,
      chargeAmountUSD: chargeResult.chargeAmountUSD,
      chargeSkippedReason: chargeResult.skipped,
    });
  } else {
    log(
      ctx,
      "No scoped amount in this settlement — skipping usage charge entirely",
      {
        shop,
        orderID,
        editID,
        totalShopAmount,
      },
    );
  }

  // Build on the gift-card-adjusted basis stored at creation (and carried
  // forward by any prior edit), rather than re-summing raw line-item
  // prices — that raw sum has no idea a gift card was ever applied, and
  // would silently hand back credit for the gift card amount on every
  // edit. Legacy orders (created before creditBasisAmount existed) have
  // no basis to build on, so they keep the old raw-sum behavior.
  const legacyCombinedAmount = roundToCents(
    updatedScopedLineItems.reduce((sum, i) => sum + i.amount, 0),
  );
  const updatedCreditBasisAmount =
    existingCreditBasisAmount != null
      ? roundToCents(existingCreditBasisAmount + scopedShopAmount)
      : null;
  const combinedAmount = updatedCreditBasisAmount ?? legacyCombinedAmount;
  const newCreditTotal = calculateCredit(
    combinedAmount,
    campaign.creditPerAmount,
    maxCredit,
  );
  const creditDelta = newCreditTotal - originalCredit;
  const updatedOriginalCredit = Math.max(originalCredit + creditDelta, 0);
  // Same direct-basis-subtraction model as the refund recompute in
  // order.server.ts, kept consistent so this doesn't silently restore
  // credit for merchandise refunded earlier on this order. Legacy orders
  // fall back to the old per-line-item computeScopedRefund approach.
  let updatedRemainingCredit: number;
  let remainingScopedAmountForLog: number;
  if (updatedCreditBasisAmount != null) {
    const scopedLineItemIDs = new Set(
      updatedScopedLineItems.map((i) => i.lineItemID),
    );
    const refundedToDate = (orderForRefunds?.refundedLineItems ?? []).reduce(
      (sum, r) =>
        scopedLineItemIDs.has(r.lineItemID) ? sum + r.refundedAmount : sum,
      0,
    );
    const remainingBasis = roundToCents(
      Math.max(updatedCreditBasisAmount - refundedToDate, 0),
    );
    const newCredit = calculateCredit(
      remainingBasis,
      campaign.creditPerAmount,
      maxCredit,
    );
    updatedRemainingCredit = Math.max(newCredit - creditUsage, 0);
    remainingScopedAmountForLog = remainingBasis;
  } else {
    const refundAware = computeScopedRefund(
      updatedScopedLineItems,
      orderForRefunds?.refundedLineItems ?? [],
      campaign.creditPerAmount,
      creditUsage,
      maxCredit
    );
    updatedRemainingCredit = refundAware.remainingCredit;
    remainingScopedAmountForLog = refundAware.remainingScopedAmount;
  }

  log(ctx, "Settled pending additions for edit", {
    shop,
    orderID,
    editID,
    remainingScopedAmount: remainingScopedAmountForLog,
    updatedCreditBasisAmount,
    updatedOriginalCredit,
    updatedRemainingCredit,
  });

  return {
    updatedEditCharges,
    updatedScopedLineItems,
    updatedCreditBasisAmount,
    updatedOriginalCredit,
    updatedRemainingCredit,
    updatedPendingEditAdditions: remainingPendingAdditions,
  };
}
