import { log } from "app/utils/logger";
import { IOrderLineItem, IScopedResource } from "app/definitions/types";
import { getScopedLineItems, IScopedLineItemSnapshot } from "redis/utils/scoped-credit";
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
    shop, accessToken, orderID, editID, additions, campaign,
    existingScopedLineItems, existingEditCharges,
    originalCredit, creditUsage, remainingPendingAdditions,
  } = params;

  const totalShopAmount = additions.reduce((s, a) => s + a.amountShop, 0);
  const totalPresentmentAmount = additions.reduce(
    (s, a) => s + a.amountPresentment, 0,
  );
  const shopCurrencyCode = additions[0].shopCurrencyCode;
  const presentmentCurrencyCode = additions[0].presentmentCurrencyCode;

  const chargeResult = await chargeUsageFee({
    shop, accessToken, orderID, editID,
    shopAmount: totalShopAmount,
    presentmentAmount: totalPresentmentAmount,
    shopCurrencyCode, presentmentCurrencyCode,
    description: `[Order #${orderID} edit ${editID}] Upsell credit fee - 1.9% of ${totalShopAmount.toFixed(2)} ${shopCurrencyCode}`,
  });

  const updatedEditCharges = chargeResult.chargeID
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
  const updatedScopedLineItems = [
    ...existingScopedLineItems,
    ...newScopedEntries,
  ];

  const combinedAmount = updatedScopedLineItems.reduce(
    (sum, i) => sum + i.amount, 0,
  );
  const newCreditTotal = Math.floor(combinedAmount / campaign.creditPerAmount);
  const creditDelta = newCreditTotal - originalCredit;
  const updatedOriginalCredit = Math.max(originalCredit + creditDelta, 0);
  const updatedRemainingCredit = Math.max(
    updatedOriginalCredit - creditUsage, 0,
  );

  log(ctx, "Settled pending additions for edit", {
    shop, orderID, editID, totalShopAmount,
    chargeID: chargeResult.chargeID,
    chargeSkippedReason: chargeResult.skipped,
    combinedAmount, updatedOriginalCredit, updatedRemainingCredit,
  });

  return {
    updatedEditCharges,
    updatedScopedLineItems,
    updatedOriginalCredit,
    updatedRemainingCredit,
    updatedPendingEditAdditions: remainingPendingAdditions,
  };
}