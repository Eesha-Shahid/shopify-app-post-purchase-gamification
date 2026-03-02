import { capitalize, getFileUrl } from "@src/utils";
import type { IPrize } from "@src/types";
import type { PrizeInfo, TreasureLogicReturn } from "./types";
import { PRIZE_LABELS } from "@src/constants";

export const useTreasureLogic = (
  prizes: IPrize[],
  playCount: number,
): TreasureLogicReturn => {
  const generatePrize = (): IPrize => {
    // Check game credit count (mode = 2)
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

    const totalWeight = weightedPrizes.reduce(
      (sum, p) => sum + (p.winningProbability.value || 0),
      0,
    );

    let random = Math.random() * totalWeight;
    for (const prize of weightedPrizes) {
      random -= prize.winningProbability.value || 0;
      if (random <= 0) return prize;
    }

    return (
      prizes.find((p) => p.type === 4) || prizes[0] // fallback to first prize
    );
  };

  //* Get prize display information
  const getPrizeInfo = (prize: IPrize): PrizeInfo => {
    const imageUrl =
      getFileUrl(prize.imageFile) ??
      (prize.type === 4
        ? "/game_assets/treasure_box/box_empty.webp"
        : "/game_assets/treasure_box/box_prize1.webp");

    let text: string;

    if (prize.type === 1 && (prize as any).discountCode) {
      text = `You won a ${prize.name}. Use code ${(prize as any).discountCode}.`;
    } else if (prize.type === 2) {
      text = `You won a Free ${prize.name}. Check your email for details.`;
    } else if (prize.type === 3) {
      text = `You won a free ${prize.name}! We'll contact you soon.`;
    } else if (prize.type === 4) {
      text = "Better Luck Next Time";
    } else if (prize.message && prize.message.trim() !== "") {
      text = prize.message;
    } else {
      text = `You won a ${capitalize(PRIZE_LABELS[prize.type])}!`;
    }

    return {
      prize,
      text,
      imageUrl,
    };
  };

  return {
    generatePrize,
    getPrizeInfo,
  };
};
