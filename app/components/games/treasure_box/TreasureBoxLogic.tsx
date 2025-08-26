export type PrizeType = "empty" | "prize1" | "prize2" | "prize3";

interface PrizeWeights {
  empty: number;
  prize1: number;
  prize2: number;
  prize3: number;
}

interface PrizeInfo {
  text: string;
  color: string;
}

interface PrizeInfoMap {
  empty: PrizeInfo;
  prize1: PrizeInfo;
  prize2: PrizeInfo;
  prize3: PrizeInfo;
}

export interface TreasureLogicReturn {
  generateRandomPrize: () => PrizeType;
  getPrizeInfo: (result: PrizeType) => PrizeInfo;
  prizeWeights: PrizeWeights;
}

export const useTreasureLogic = (): TreasureLogicReturn => {
  //* Weighted probability system for prizes
  //* Higher weight = higher chance of getting that prize
  const prizeWeights: PrizeWeights = {
    empty: 40, // 40% chance
    prize1: 30, // 30% chance (small prize)
    prize2: 20, // 20% chance (medium prize)
    prize3: 10, // 10% chance (large prize)
  };

  //* Generate random prize based on weighted probability
  const generateRandomPrize = (): PrizeType => {
    const totalWeight = Object.values(prizeWeights).reduce(
      (sum, weight) => sum + weight,
      0,
    );
    let random = Math.random() * totalWeight;

    for (const [prize, weight] of Object.entries(prizeWeights)) {
      random -= weight;
      if (random <= 0) {
        return prize as PrizeType;
      }
    }
    return "empty"; // fallback
  };

  //* Get prize display information
  const getPrizeInfo = (result: PrizeType): PrizeInfo => {
    const prizeInfo: PrizeInfoMap = {
      empty: { text: "Better luck next time!", color: "text-gray-200" },
      prize1: { text: "Small Prize Won!", color: "text-green-400" },
      prize2: { text: "Medium Prize Won!", color: "text-orange-300" },
      prize3: { text: "Large Prize Won!", color: "text-amber-500" },
    };
    return prizeInfo[result] || prizeInfo["empty"];
  };

  return {
    generateRandomPrize,
    getPrizeInfo,
    prizeWeights,
  };
};
