import {
  ICampaignSnapshot,
  IOrder,
  IOrderLineItem,
  IOrderRefundedLineItem,
  IScopedResource,
} from "app/definitions/types";
export interface IScopedLineItemSnapshot {
  lineItemID: string;
  productID: string;
  amount: number;
}

// Money never legitimately carries more than 2 decimal places. Rounding to
// the nearest cent here removes IEEE-754 floating-point summation/subtraction
// noise (e.g. 599.99999999999994 instead of 600) before it reaches a
// Math.floor() credit-threshold division, where that noise can silently cost
// a whole credit. It can only remove invisible drift — it can never hide a
// real difference.
export function roundToCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** Credits for an amount: 1 per creditPerAmount, never above maxCredit (null = no limit). */
export function calculateCredit(
  amount: number,
  creditPerAmount: number,
  maxCredit?: number | null,
): number {
  const credit = Math.max(Math.floor(amount / creditPerAmount), 0);
  return maxCredit != null && maxCredit > 0
    ? Math.min(credit, maxCredit)
    : credit;
}

export function buildCampaignSnapshot(campaign: {
  maxCredit?: number | null;
}): ICampaignSnapshot {
  return { maxCredit: campaign.maxCredit ?? null };
}

export function getSnapshotMaxCredit(snapshot: unknown): number | null {
  const value = (snapshot as ICampaignSnapshot | null)?.maxCredit;
  return typeof value === "number" && value > 0 ? value : null;
}

export function getScopedLineItems(
  lineItems: IOrderLineItem[],
  scopeType: "ALL" | "SPECIFIC",
  scopedResources: IScopedResource[] | null | undefined,
): IScopedLineItemSnapshot[] {
  if (scopeType === "ALL") {
    // "All products" — every line item counts.
    return lineItems.map((item) => ({
      lineItemID: item.lineItemID,
      productID: item.productID,
      amount: item.amount,
    }));
  }

  if (!scopedResources || scopedResources.length === 0) {
    // "Specific" mode chosen, but nothing selected — nothing counts.
    return [];
  }

  const scopedCollectionIDs = new Set(
    scopedResources.filter((r) => r.type === "COLLECTION").map((r) => r.id),
  );
  // Whole-product scoping: a PRODUCT entry with no variantIds restricts
  // nothing further — any variant of that product counts.
  const scopedWholeProductIDs = new Set(
    scopedResources
      .filter((r) => r.type === "PRODUCT" && !r.variantIds?.length)
      .map((r) => r.id),
  );
  // Variant-level scoping: only these specific variants count.
  const scopedVariantIDs = new Set(
    scopedResources
      .filter((r) => r.type === "PRODUCT" && r.variantIds?.length)
      .flatMap((r) => r.variantIds as string[]),
  );

  return lineItems
    .filter(
      (item) =>
        scopedWholeProductIDs.has(item.productID) ||
        (item.variantID != null && scopedVariantIDs.has(item.variantID)) ||
        item.collectionIDs.some((id) => scopedCollectionIDs.has(id)),
    )
    .map((item) => ({
      lineItemID: item.lineItemID,
      productID: item.productID,
      amount: item.amount,
    }));
}

export function calculateScopedSpentAmount(
  lineItems: IOrderLineItem[],
  scopeType: "ALL" | "SPECIFIC",
  scopedResources: IScopedResource[] | null | undefined,
): number {
  return roundToCents(
    getScopedLineItems(lineItems, scopeType, scopedResources).reduce(
      (sum, item) => sum + item.amount,
      0,
    ),
  );
}

export function computeOrderLevelRefund(
  responseOrder: IOrder,
  creditPerAmount: number,
  creditUsage: number,
  maxCredit?: number | null,
): { netProductAmount: number; newCredit: number; remainingCredit: number } {
  const { subtotalAmount, refundedProductAmount } = responseOrder;

  const netProductAmount = roundToCents(
    Math.max(subtotalAmount - refundedProductAmount, 0),
  );
  const newCredit = calculateCredit(
    netProductAmount,
    creditPerAmount,
    maxCredit,
  );
  const remainingCredit = Math.max(newCredit - creditUsage, 0);

  return { netProductAmount, newCredit, remainingCredit };
}

export function computeScopedRefund(
  scopedLineItems: IScopedLineItemSnapshot[],
  refundedLineItems: IOrderRefundedLineItem[],
  creditPerAmount: number,
  creditUsage: number,
  maxCredit?: number | null,
): {
  remainingScopedAmount: number;
  newCredit: number;
  remainingCredit: number;
} {
  const refundedByLineItem = new Map<string, number>();
  for (const r of refundedLineItems ?? []) {
    refundedByLineItem.set(
      r.lineItemID,
      (refundedByLineItem.get(r.lineItemID) ?? 0) + r.refundedAmount,
    );
  }

  const remainingScopedAmount = roundToCents(
    scopedLineItems.reduce((sum, item) => {
      const refunded = refundedByLineItem.get(item.lineItemID) ?? 0;
      return sum + Math.max(item.amount - refunded, 0);
    }, 0),
  );

  const newCredit = calculateCredit(
    remainingScopedAmount,
    creditPerAmount,
    maxCredit,
  );
  const remainingCredit = Math.max(newCredit - creditUsage, 0);

  return { remainingScopedAmount, newCredit, remainingCredit };
}
