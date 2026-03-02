import type { INoPrize, IPrize } from "@src/types";
import { createContext, useContext, useState, type FC } from "react";
import type { Box3DContextType, Box3DProviderProps } from "./types";
import { useGameStore } from "@src/stores/useGameStore";
import { capitalize } from "@src/utils";
import { PRIZE_LABELS } from "@src/constants";

const Box3DContext = createContext<Box3DContextType | undefined>(undefined);

export const Box3DProvider: FC<Box3DProviderProps> = ({ children }) => {
  const prizes = useGameStore((s) => s.prizes);
  const playCount = useGameStore((s) => s.playCount);
  const startGameSession = useGameStore((s) => s.startGameSession);
  const addPrizeWon = useGameStore((s) => s.addPrizeWon);

  //* Game's initial states
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [boxAnimationActive, setBoxAnimationActive] = useState<boolean>(false);

  //* Box shaking states
  const [isShaking, setIsShaking] = useState<boolean>(false);

  //* Prize states
  const [currentPrize, setCurrentPrize] = useState<IPrize | null>(null);

  //* Gold brick states
  const [showWinModal, setShowWinModal] = useState<boolean>(false);

  // --- Prize generation logic ---
  const generatePrize = (): IPrize => {
    // 1. Credit count rule (mode = 2)
    const match = prizes.find(
      (p) =>
        p.winningProbability.mode === 2 &&
        p.winningProbability.value === playCount,
    );
    if (match) return match;

    // 2. Weighted random (mode = 1)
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

    // 3. Fallback: NoPrize
    return {
      id: -1,
      name: "No Prize",
      type: 4,
      winningProbability: { mode: 1, value: 0 },
      imageFile: null,
    } as INoPrize;
  };

  const generatePrizeOutcome = (): IPrize => {
    const prize = generatePrize();
    let message: string;

    if (prize.type === 1 && (prize as any).discountCode) {
      message = `You won a ${prize.name}. Use code ${(prize as any).discountCode}.`;
    } else if (prize.type === 2) {
      message = `You won a Free ${prize.name}. Check your email for details.`;
    } else if (prize.type === 3) {
      message = `You won a free ${prize.name}! We'll contact you soon.`;
    } else if (prize.type === 4) {
      message = "Better Luck Next Time";
    } else if (prize.message && prize.message.trim() !== "") {
      message = prize.message;
    } else {
      message = `You won a ${capitalize(PRIZE_LABELS[prize.type])}!`;
    }
    return { ...prize, message };
  };

  //* Box click function
  const handleBoxClick = (): void => {
    // Only allow clicks when game is active and box is not already animating or shaking
    if (
      gameStarted &&
      !boxAnimationActive &&
      !isShaking
    ) {
      setIsShaking(true);

      // Wait for the final shake animation to complete, then open box
      setTimeout(async () => {
        // Start box opening animation
        setBoxAnimationActive(true);
        const prize = generatePrizeOutcome();
        setCurrentPrize(prize);
        await addPrizeWon(prize.id);
        setShowWinModal(true);
      }, 200); // Wait for shake animation to complete
    }
  };


  //* Start game function
  const startGame = async () => {
    await startGameSession();
    setGameStarted(true);
    setBoxAnimationActive(false);
    setIsShaking(false);
    setCurrentPrize(null);
    setShowWinModal(false);
  };

  //* Context values
  const contextValue: Box3DContextType = {
    gameStarted,
    boxAnimationActive,
    isShaking,
    currentPrize,
    showWinModal,
    setBoxAnimationActive,
    setIsShaking,
    handleBoxClick,
    startGame,
    prizes,
  };

  return (
    <Box3DContext.Provider value={contextValue}>
      {children}
    </Box3DContext.Provider>
  );
};

//* Custom hook to use Box Game Context
export const useBox3D = (): Box3DContextType => {
  const context = useContext(Box3DContext);
  if (!context) {
    throw new Error("useBox3D must be used within a Box3DProvider");
  }

  return context;
};
