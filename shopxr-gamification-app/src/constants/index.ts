import { PrizeType } from "./enums";

export const PRIZE_LABELS: Record<number, PrizeType> = {
  1: PrizeType.Coupon,
  2: PrizeType.FreeProduct,
  3: PrizeType.CustomPrize,
  4: PrizeType.NoPrize
}

export const PRIZE_VALUES: Record<
  PrizeType,
  { value: number; description: string }
> = {
  [PrizeType.Coupon]: {
    value: 1,
    description:
      "Create a discount code from Shopify’s interface, and add the unique code here."
  },
  [PrizeType.FreeProduct]: {
    value: 2,
    description:
      "Select the product(s) from your store that you will like to give as a prize."
  },
  [PrizeType.CustomPrize]: {
    value: 3,
    description: "*This is a custom prize that you can define, even if it is not currently listed in your store (e.g. a brand new iPhone 17). Simply enter the prize name accordingly."
  },
  [PrizeType.NoPrize]: {
    value: 4,
    description: "*No prize will be given out. Simply enter the prize name accordingly (e.g. “Better Luck Next Time”)."
  },
};