import { OrderLineItemNode } from "redis/types";
import { IOrderLineItem } from "app/definitions/types";

export function calculateNetAmount(item: OrderLineItemNode): number {
  return Number(item.discountedTotalSet?.shopMoney?.amount ?? 0);
}

export function toIOrderLineItem(item: OrderLineItemNode, amount: number): IOrderLineItem {
  return {
    lineItemID: item.id,
    productID: item.product?.id ?? "",
    variantID: item.variant?.id ?? null,
    collectionIDs: (item.product?.collections?.edges ?? []).map((e) => e.node.id),
    amount,
  };
}