import { PRIZE_LABELS, PRIZE_VALUES } from "app/constants";
import { IPrize, ICouponPrize } from "app/definitions/types";

export const getPrizeMessage = (prize: IPrize): string => {
  if (prize.message?.trim()) return prize.message;

  const base = PRIZE_VALUES[PRIZE_LABELS[prize.type]].congratulatory_message;

  const value =
    prize.type === 1
      ? (prize as ICouponPrize).discountCode
      : prize.name;

  const placeholder =
    prize.type === 1
      ? "(coupon code)"
      : prize.type === 2
      ? "product"
      : "(special prize)";

  return value?.trim() ? base.replace(placeholder, value) : base;
};

export const getGameHeader = (credits: number): string => {
  const creditText = `${credits} game ${credits === 1 ? "credit" : "credits"}`;
  const actionText =
    credits > 0
      ? "Select to start and win your prize."
      : "Shop to earn more game credits.";

  return `You have ${creditText} left. ${actionText}`;
};