import { IOrderLineItem } from "app/definitions/types";

export interface IScopedResource {
  type: "COLLECTION" | "PRODUCT";
  id: string;
  title: string;
  variantIds?: string[];
}

export interface IScopedLineItemSnapshot {
  lineItemID: string;
  productID: string;
  amount: number;
}

export function getScopedLineItems(
  lineItems: IOrderLineItem[],
  scopedResources: IScopedResource[] | null | undefined,
): IScopedLineItemSnapshot[] {
  if (scopedResources == null) {
    // "All products" — every line item counts.
    return lineItems.map((item) => ({
      lineItemID: item.lineItemID,
      productID: item.productID,
      amount: item.amount,
    }));
  }

  if (scopedResources.length === 0) {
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
  scopedResources: IScopedResource[] | null | undefined,
): number {
  return getScopedLineItems(lineItems, scopedResources).reduce(
    (sum, item) => sum + item.amount,
    0,
  );
}