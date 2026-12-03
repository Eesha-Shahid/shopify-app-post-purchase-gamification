import { log } from "app/utils/logger";
import { IOrderLineItem, IScopedResource } from "app/definitions/types";
import {
  getScopedLineItems,
  IScopedLineItemSnapshot,
} from "redis/utils/scoped-credit";
import { PendingEditAddition } from "redis/types";
import { chargeUsageFee } from "./charge-usage-fee";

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
  existingEditCharges: Array<{
    editID: string;
    shopifyChargeId: string;
    amountUSD?: number;
  }>;
  originalCredit: number;
  creditUsage: number;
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
    existingEditCharges,
    originalCredit,
    creditUsage,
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

  const combinedAmount = updatedScopedLineItems.reduce(
    (sum, i) => sum + i.amount,
    0,
  );
  const newCreditTotal = Math.floor(combinedAmount / campaign.creditPerAmount);
  const creditDelta = newCreditTotal - originalCredit;
  const updatedOriginalCredit = Math.max(originalCredit + creditDelta, 0);
  const updatedRemainingCredit = Math.max(
    updatedOriginalCredit - creditUsage,
    0,
  );

  log(ctx, "Settled pending additions for edit", {
    shop,
    orderID,
    editID,
    combinedAmount,
    updatedOriginalCredit,
    updatedRemainingCredit,
  });

  return {
    updatedEditCharges,
    updatedScopedLineItems,
    updatedOriginalCredit,
    updatedRemainingCredit,
    updatedPendingEditAdditions: remainingPendingAdditions,
  };
}
