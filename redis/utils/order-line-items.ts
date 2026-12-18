import { OrderLineItemNode } from "redis/types";
import { IOrderLineItem } from "app/definitions/types";

type MoneyField = "shopMoney" | "presentmentMoney";

// What the customer actually pays for this line: after line-level AND
// order-level discounts / codes (same as orders/create's discount_allocations).
// min() keeps any edit discount that only discountedTotalSet reflects.
export function netLineTotal(
  item: OrderLineItemNode,
  moneyField: MoneyField = "shopMoney",
): number {
  const original = Number(item.originalTotalSet?.[moneyField]?.amount ?? 0);
  const discounted = Number(item.discountedTotalSet?.[moneyField]?.amount ?? 0);
  const allocated = (item.discountAllocations ?? []).reduce(
    (sum, a) => sum + Number(a.allocatedAmountSet?.[moneyField]?.amount ?? 0),
    0,
  );
  return Math.max(Math.min(discounted, original - allocated), 0);
}

export function calculateNetAmount(item: OrderLineItemNode): number {
  return netLineTotal(item);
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