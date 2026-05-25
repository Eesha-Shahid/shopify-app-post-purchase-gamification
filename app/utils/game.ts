import { PRIZE_LABELS, PRIZE_VALUES } from "app/constants";
import { IPrize, ICouponPrize, INoPrize } from "app/definitions/types";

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

export const generateRandomPrize = (prizes: IPrize[], playCount: number): IPrize => {
    // Exact-match prize (mode = 2)
    const match = prizes.find(
      (p) =>
        p.winningProbability.mode === 2 &&
        p.winningProbability.value === playCount,
    );
    if (match) return match;

    // Weighted probability (mode = 1)
    const weightedPrizes = prizes.filter(
      (p) => p.winningProbability.mode === 1 && p.winningProbability.value,
    );
    if (weightedPrizes.length > 0) {
      const totalWeight = weightedPrizes.reduce(
        (sum, p) => sum + (p.winningProbability.value ?? 0),
        0,
      );
      let random = Math.random() * totalWeight;

      for (const prize of weightedPrizes) {
        random -= prize.winningProbability.value ?? 0;
        if (random <= 0) return prize;
      }
    }

    // Fallback: no prize
    return {
      id: -1,
      name: "No Prize",
      type: 4,
      message: "Better luck next time!",
      winningProbability: { mode: 1, value: 0 },
      imageFile: null,
    } as INoPrize;
  };