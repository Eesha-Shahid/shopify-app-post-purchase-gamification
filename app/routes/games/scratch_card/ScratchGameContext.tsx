import React, { createContext, useContext, useState, ReactNode } from "react";

export interface Prize {
  name: string;
  icon: string;
  probability: number;
  color: string;
}

export type GameState = "ready" | "scratching" | "revealed" | "gameover";

export interface ScratchGameContextType {
  remainingChances: number;
  currentPrize: Prize | null;
  isScratchedEnough: boolean;
  gameState: GameState;
  scratchPercentage: number;
  setScratchPercentage: (percentage: number) => void;
  startNewGame: () => void;
  finishScratch: () => void;
  resetGame: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
}

//* Prize Logic
export const prizes: Prize[] = [
  {
    name: "Gift Card $50",
    icon: "🎁",
    probability: 0.2,
    color: "text-green-500",
  },
  { name: "Smartwatch", icon: "⌚", probability: 0.1, color: "text-green-500" },
  {
    name: "Chocolate Box",
    icon: "🍫",
    probability: 0.25,
    color: "text-green-600",
  },
  {
    name: "Sticker Pack",
    icon: "🏷️",
    probability: 0.3,
    color: "text-green-500",
  },
  {
    name: "Better Luck Next Time",
    icon: "🙏",
    probability: 0.15,
    color: "text-gray-500",
  },
];

//* Function to generate a random prize
export const getRandomPrize = (): Prize => {
  const total = prizes.reduce((sum, p) => sum + p.probability, 0);
  const rand = Math.random() * total;
  let cumulative = 0;
  for (const prize of prizes) {
    cumulative += prize.probability;
    if (rand < cumulative) return prize;
  }
  return prizes[0];
};

//* Context for Scratch Game
export const ScratchGameContext = createContext<
  ScratchGameContextType | undefined
>(undefined);

interface ScratchGameProviderProps {
  children: ReactNode;
}

export const ScratchGameProvider: React.FC<ScratchGameProviderProps> = ({
  children,
}) => {
  // Initial Game States
  const [remainingChances, setRemainingChances] = useState<number>(3);
  const [currentPrize, setCurrentPrize] = useState<Prize | null>(null);
  const [isScratchedEnough, setIsScratchedEnough] = useState<boolean>(false);
  const [gameState, setGameState] = useState<GameState>("ready");
  const [scratchPercentage, setScratchPercentage] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const startNewGame = (): void => {
    if (remainingChances > 0) {
      setCurrentPrize(getRandomPrize());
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
