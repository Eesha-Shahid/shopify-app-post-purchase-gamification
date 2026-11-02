import { IOrder, IOrderLineItem, IOrderRefundedLineItem, IScopedResource } from "app/definitions/types";
export interface IScopedLineItemSnapshot {
  lineItemID: string;
  productID: string;
  amount: number;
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
  return getScopedLineItems(lineItems, scopeType, scopedResources).reduce(
    (sum, item) => sum + item.amount,
    0,
  );
}

export function computeOrderLevelRefund(
  responseOrder: IOrder,
  creditPerAmount: number,
  creditUsage: number,
): { netProductAmount: number; newCredit: number; remainingCredit: number } {
  const { subtotalAmount, refundedProductAmount } = responseOrder;

  const netProductAmount = Math.max(subtotalAmount - refundedProductAmount, 0);
  const newCredit = Math.max(Math.floor(netProductAmount / creditPerAmount), 0);
  const remainingCredit = Math.max(newCredit - creditUsage, 0);

  return { netProductAmount, newCredit, remainingCredit };
}

export function computeScopedRefund(
  scopedLineItems: IScopedLineItemSnapshot[],
  refundedLineItems: IOrderRefundedLineItem[],
  creditPerAmount: number,
  creditUsage: number,
): { remainingScopedAmount: number; newCredit: number; remainingCredit: number } {
  const refundedByLineItem = new Map<string, number>();
  for (const r of refundedLineItems ?? []) {
    refundedByLineItem.set(
      r.lineItemID,
      (refundedByLineItem.get(r.lineItemID) ?? 0) + r.refundedAmount,
    );
  }

  const remainingScopedAmount = scopedLineItems.reduce((sum, item) => {
    const refunded = refundedByLineItem.get(item.lineItemID) ?? 0;
    return sum + Math.max(item.amount - refunded, 0);
  }, 0);

  const newCredit = Math.max(
    Math.floor(remainingScopedAmount / creditPerAmount),
    0,
  );
  const remainingCredit = Math.max(newCredit - creditUsage, 0);

  return { remainingScopedAmount, newCredit, remainingCredit };
}