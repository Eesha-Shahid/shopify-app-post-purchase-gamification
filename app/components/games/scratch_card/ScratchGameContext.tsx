import { PRIZE_LABELS } from "app/constants";
import { ICouponPrize, INoPrize, IPrize } from "app/definitions/types";
import React, { createContext, useContext, useState, ReactNode } from "react";
import { GameState, PrizeDisplay, ScratchGameContextType } from "./types";
import { IWidgetSettings } from "../types";
import { capitalize } from "app/utils";

//* Prize Logic
const mapPrizeToDisplay = (prize: IPrize): PrizeDisplay => {
  let icon = "";
  let defaultName = prize.name;

  switch (prize.type) {
    case 1:
      icon = "💸";
      break;
    case 2:
      icon = "🎁";
      break;
    case 3:
      icon = "🎉";
      break;
    case 4:
      icon = "🙏";
      defaultName = "Better Luck Next Time";
      break;
  }

  let message: string;
  if (prize.type === 1 && (prize as any).discountCode) {
    message = `You won a ${prize.name}. Use code ${(prize as any).discountCode}.`;
  } else if (prize.type === 2) {
    message = `You won a Free ${prize.name}. Check your email for details.`;
  } else if (prize.type === 4) {
    message = "Better Luck Next Time";
  } else if (prize.message && prize.message.trim() !== "") {
    message = prize.message;
  } else {
    message = `You won a ${capitalize(PRIZE_LABELS[prize.type])}!`;
  }

  return {
    icon,
    type: prize.type,
    discountCode: (prize as ICouponPrize).discountCode,
    name: defaultName,
    message,
    image:
      prize.imageFile?.url instanceof File
        ? window.URL.createObjectURL(prize.imageFile?.url)
        : (prize.imageFile?.url as string | null),
  };
};

//* Prize selection logic
const getRandomPrize = (prizes: IPrize[], playCount: number): PrizeDisplay => {
  // 1. Check credit count mode
  const creditPrize = prizes.find(
    (p) =>
      p.winningProbability.mode === 2 &&
      p.winningProbability.value === playCount,
  );
  if (creditPrize) return mapPrizeToDisplay(creditPrize);

  // 2. Weighted random among percentage mode
  const percentagePrizes = prizes.filter(
    (p) => p.winningProbability.mode === 1 && p.winningProbability.value,
  );

  if (percentagePrizes.length > 0) {
    const totalWeight = percentagePrizes.reduce(
      (sum, p) => sum + (p.winningProbability.value ?? 0),
      0,
    );
    let random = Math.random() * totalWeight;

    for (const prize of percentagePrizes) {
      random -= prize.winningProbability.value ?? 0;
      if (random <= 0) return mapPrizeToDisplay(prize);
    }
  }

  // 3. Fallback → NoPrize
  const noPrize: INoPrize = {
    id: -1,
    type: 4,
    name: "No Prize",
    message: "",
    winningProbability: { mode: 1, value: 0 },
    imageFile: null,
  };
  return mapPrizeToDisplay(noPrize);
};

//* Context for Scratch Game
export const ScratchGameContext = createContext<
  ScratchGameContextType | undefined
>(undefined);

interface ScratchGameProviderProps {
  children: ReactNode;
  prizes: IPrize[];
  playCount: number;
  widgetSettings: (IWidgetSettings & { creditPerAmount: number }) | null;
}

export const ScratchGameProvider: React.FC<ScratchGameProviderProps> = ({
  children,
  prizes,
  playCount,
  widgetSettings,
}) => {
  // Initial Game States
  const [remainingChances, setRemainingChances] = useState<number>(3);
  const [currentPrize, setCurrentPrize] = useState<PrizeDisplay | null>(null);
  const [isScratchedEnough, setIsScratchedEnough] = useState<boolean>(false);
  const [gameState, setGameState] = useState<GameState>("ready");
  const [scratchPercentage, setScratchPercentage] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const startNewGame = (): void => {
    if (remainingChances > 0) {
      const prize = getRandomPrize(prizes, playCount);
      setCurrentPrize(prize);
      setIsScratchedEnough(false);
      setGameState("scratching");
      setScratchPercentage(0);
    }
  };

  const finishScratch = (): void => {
    setIsScratchedEnough(true);
    setGameState("revealed");
    setRemainingChances((prev) => prev - 1);
  };

  const resetGame = (): void => {
    setRemainingChances(3);
    setCurrentPrize(null);
    setIsScratchedEnough(false);
    setGameState("ready");
    setScratchPercentage(0);
  };

  const toggleSound = (): void => {
    setSoundEnabled((prev) => !prev);
  };

  const value: ScratchGameContextType = {
    remainingChances,
    currentPrize,
    isScratchedEnough,
    gameState,
    scratchPercentage,
    setScratchPercentage,
    startNewGame,
    finishScratch,
    resetGame,
    soundEnabled,
    toggleSound,
    prizes,
    widgetSettings,
  };

  return (
    <ScratchGameContext.Provider value={value}>
      {children}
    </ScratchGameContext.Provider>
  );
};

//* Custom hook to use context
export const useScratchGame = (): ScratchGameContextType => {
  const context = useContext(ScratchGameContext);
  if (!context) {
    throw new Error("useScratchGame must be used within ScratchGameProvider");
  }
  return context;
};
