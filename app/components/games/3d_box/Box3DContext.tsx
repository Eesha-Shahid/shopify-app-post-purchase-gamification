import { INoPrize, IPrize } from "app/definitions/types";
import { createContext, useContext, useState, ReactNode, FC } from "react";
import { IWidgetSettings } from "../types";
import { capitalize } from "app/utils";
import { PRIZE_LABELS } from "app/constants";

export interface Box3DContextType {
  // Game states
  chances: number;
  gameStarted: boolean;
  gameOver: boolean;
  boxAnimationActive: boolean;

  widgetSettings: (IWidgetSettings & { creditPerAmount: number }) | null;
  prizes: IPrize[];

  // Box Shaking States
  isShaking: boolean;

  // Prize States
  currentPrize: IPrize | null;
  prizeOutcomes: IPrize[];

  // Gold Brick States
  showWinModal: boolean;

  // State Setters
  setBoxAnimationActive: (active: boolean) => void;
  setIsShaking: (shaking: boolean) => void;

  // Game Functions
  handleBoxClick: () => void;
  continueGame: () => void;
  startGame: () => void;
  resetGame: () => void;
}

const Box3DContext = createContext<Box3DContextType | undefined>(undefined);

interface Box3DProviderProps {
  children: ReactNode;
  prizes: IPrize[];
  playCount: number;
  widgetSettings: (IWidgetSettings & { creditPerAmount: number }) | null;
}

export const Box3DProvider: FC<Box3DProviderProps> = ({
  children,
  prizes,
  playCount,
  widgetSettings,
}) => {
  //* Game's initial states
  const [chances, setChances] = useState<number>(3);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [boxAnimationActive, setBoxAnimationActive] = useState<boolean>(false);

  //* Box shaking states
  const [isShaking, setIsShaking] = useState<boolean>(false);

  //* Prize states
  const [currentPrize, setCurrentPrize] = useState<IPrize | null>(null);
  const [prizeOutcomes, setPrizeOutcomes] = useState<IPrize[]>([]);

  //* Gold brick states
  const [showGoldBrick, setShowGoldBrick] = useState<boolean>(false);
  const [showWinModal, setShowWinModal] = useState<boolean>(false);
  const [goldBrickPositions, setGoldBrickPositions] = useState<boolean[]>([]);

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

  const generatePrizeOutcomes = (): IPrize[] => {
    const outcomes: IPrize[] = [];
    for (let i = 0; i < 3; i++) {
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
      outcomes.push({ ...prize, message });
    }
    setPrizeOutcomes(outcomes);
    return outcomes;
  };

  //* Box click function
  const handleBoxClick = (): void => {
    // Only allow clicks when game is active and box is not already animating or shaking
    if (
      chances > 0 &&
      gameStarted &&
      !gameOver &&
      !boxAnimationActive &&
      !isShaking
    ) {
      setIsShaking(true);

      // Wait for the final shake animation to complete, then open box
      setTimeout(() => {
        // Start box opening animation
        setBoxAnimationActive(true);

        // Check if this attempt should have a gold brick
        const currentAttempt = 3 - chances;
        const prize = prizeOutcomes[currentAttempt];
        setCurrentPrize(prize);
        setShowWinModal(true);

        // Reduce chances
        const newChances = chances - 1;
        setChances(newChances);

        // Check if game is over
        if (newChances === 0) {
          setGameOver(true);
        }
      }, 400); // Wait for shake animation to complete
    }
  };

  //* Continue after winning gold function
  const continueGame = (): void => {
    setShowWinModal(false);
    setBoxAnimationActive(false);
  };

  //* Start game function
  const startGame = (): void => {
    setGameStarted(true);
    const outcomes = generatePrizeOutcomes();
  };

  //* Reset game function
  const resetGame = (): void => {
    setChances(3);
    setGameStarted(false);
    setGameOver(false);
    setBoxAnimationActive(false);
    setIsShaking(false);
    setCurrentPrize(null);
    setPrizeOutcomes([]);
    setShowGoldBrick(false);
    setShowWinModal(false);
    setGoldBrickPositions([]);
  };

  //* Context values
  const contextValue: Box3DContextType = {
    chances,
    gameStarted,
    gameOver,
    boxAnimationActive,
    isShaking,
    currentPrize,
    prizeOutcomes,
    showWinModal,
    setBoxAnimationActive,
    setIsShaking,
    handleBoxClick,
    continueGame,
    startGame,
    resetGame,
    prizes,
    widgetSettings,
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
