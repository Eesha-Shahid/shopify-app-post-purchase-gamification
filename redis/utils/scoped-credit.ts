import { IOrderLineItem } from "app/definitions/types";

export interface IScopedResource {
  type: "COLLECTION" | "PRODUCT";
  id: string;
  title: string;
}

export function calculateScopedSpentAmount(
  lineItems: IOrderLineItem[],
  scopedResources: IScopedResource[] | null | undefined,
): number {
  if (!scopedResources || scopedResources.length === 0) {
    return 0;
  }

  const scopedProductIDs = new Set(
    scopedResources.filter((r) => r.type === "PRODUCT").map((r) => r.id),
  );
  const scopedCollectionIDs = new Set(
    scopedResources.filter((r) => r.type === "COLLECTION").map((r) => r.id),
  );

  return lineItems.reduce((sum, item) => {
    const inScope =
      scopedProductIDs.has(item.productID) ||
      item.collectionIDs.some((id) => scopedCollectionIDs.has(id));
    return inScope ? sum + item.amount : sum;
  }, 0);
}