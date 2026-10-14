import { IOrderLineItem } from "app/definitions/types";

export interface IScopedResource {
  type: "COLLECTION" | "PRODUCT";
  id: string;
  title: string;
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
  if (!scopedResources || scopedResources.length === 0) return [];

  const scopedProductIDs = new Set(
    scopedResources.filter((r) => r.type === "PRODUCT").map((r) => r.id),
  );
  const scopedCollectionIDs = new Set(
    scopedResources.filter((r) => r.type === "COLLECTION").map((r) => r.id),
  );

  return lineItems
    .filter(
      (item) =>
        scopedProductIDs.has(item.productID) ||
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