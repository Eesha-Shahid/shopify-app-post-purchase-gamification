import { INoPrize, IPrize } from "app/definitions/types";
import { createContext, useContext, useState, ReactNode, FC } from "react";

export interface Box3DContextType {
  // Game states
  chances: number;
  gameStarted: boolean;
  gameOver: boolean;
  boxAnimationActive: boolean;

  // Box Shaking States
  shakeCount: number;
  requiredShakes: number;
  isShaking: boolean;

  // Prize States
  currentPrize: IPrize | null;
  prizeOutcomes: IPrize[];

  // Gold Brick States
  showGoldBrick: boolean;
  showWinModal: boolean;
  goldBrickPositions: boolean[];

  // State Setters
  setBoxAnimationActive: (active: boolean) => void;
  setIsShaking: (shaking: boolean) => void;

  // Game Functions
  handleBoxClick: () => void;
  continueGame: () => void;
  quitGame: () => void;
  startGame: () => void;
  resetGame: () => void;
}

const Box3DContext = createContext<Box3DContextType | undefined>(undefined);

interface Box3DProviderProps {
  children: ReactNode;
  prizes: IPrize[];
  playCount: number;
}

export const Box3DProvider: FC<Box3DProviderProps> = ({ 
  children, prizes, playCount
}) => {
  //* Game's initial states
  const [chances, setChances] = useState<number>(3);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [boxAnimationActive, setBoxAnimationActive] = useState<boolean>(false);

  //* Box shaking states
  const [shakeCount, setShakeCount] = useState<number>(0);
  const [requiredShakes, setRequiredShakes] = useState<number>(0);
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
        p.winningProbability.value === playCount
    );
    if (match) return match;

    // 2. Weighted random (mode = 1)
    const weightedPrizes = prizes.filter(
      (p) => p.winningProbability.mode === 1 && p.winningProbability.value
    );

    if (weightedPrizes.length > 0) {
      const totalWeight = weightedPrizes.reduce(
        (sum, p) => sum + (p.winningProbability.value ?? 0),
        0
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
      outcomes.push(generatePrize());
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
      // If this is the first click of a new attempt, set random required shakes
      if (shakeCount === 0) {
        const newRequiredShakes = Math.floor(Math.random() * 4) + 7; // Random between 7 and 10
        setRequiredShakes(newRequiredShakes);

        // For the first click, just shake and increment - don't check completion yet
        setShakeCount(1);
        setIsShaking(true);
        return; // Exit early for first click
      }

      // Increment shake count and trigger shake
      const newShakeCount = shakeCount + 1;
      setShakeCount(newShakeCount);

      // Always trigger shake animation for every click
      setIsShaking(true);

      // Check if we've reached the required number of shakes
      if (newShakeCount >= requiredShakes) {
        // Wait for the final shake animation to complete, then open box
        setTimeout(() => {
          // Reset shake states
          setShakeCount(0);
          setRequiredShakes(0);

          // Start box opening animation
          setBoxAnimationActive(true);

          // Check if this attempt should have a gold brick
          const currentAttempt = 3 - chances;
          const prize = prizeOutcomes[currentAttempt];
          setCurrentPrize(prize);

          // If we got some prize
          if (prize.type !== 4) {
            // Show gold brick after a delay to let box open
            setTimeout(() => {
              setShowGoldBrick(true);
            }, 1000);

            // Show win modal after gold animation
            setTimeout(() => {
              setShowGoldBrick(false);
              setShowWinModal(true);
            }, 4000);
          } else {
            // No gold brick, just close box and continue
            setTimeout(() => {
              console.log("Closing box after timeout - no gold");
              setBoxAnimationActive(false);

              // Reduce chances
              const newChances = chances - 1;
              setChances(newChances);

              // Check if game is over
              if (newChances === 0) {
                console.log("Game over - no more chances");
                setGameOver(true);
              }
            }, 3000);
          }
        }, 400); // Wait for shake animation to complete
      } else {
      }
    } else {
    }
  };

  //* Continue after winning gold function
  const continueGame = (): void => {
    setShowWinModal(false);
    setBoxAnimationActive(false);

    // Reduce chances
    const newChances = chances - 1;
    setChances(newChances);

    // Check if game is over
    if (newChances === 0) {
      console.log("Game over - no more chances after win");
      setGameOver(true);
    }
  };

  //* Quit game and return to start
  const quitGame = (): void => {
    setShowWinModal(false);
    setBoxAnimationActive(false);
    resetGame();
  };

  //* Start game function
  const startGame = (): void => {
    setGameStarted(true);
    const outcomes = generatePrizeOutcomes();
    console.log("Game started with prize outcomes:", outcomes);
  };

  //* Reset game function
  const resetGame = (): void => {
    setChances(3);
    setGameStarted(false);
    setGameOver(false);
    setBoxAnimationActive(false);
    setShakeCount(0);
    setRequiredShakes(0);
    setIsShaking(false);
    setCurrentPrize(null);
    setPrizeOutcomes([]);
    setShowGoldBrick(false);
    setShowWinModal(false);
    setGoldBrickPositions([]);
    console.log("Game reset");
  };

  //* Context values
  const contextValue: Box3DContextType = {
    chances,
    gameStarted,
    gameOver,
    boxAnimationActive,
    shakeCount,
    requiredShakes,
    isShaking,
    currentPrize,
    prizeOutcomes,
    showGoldBrick,
    showWinModal,
    goldBrickPositions,
    setBoxAnimationActive,
    setIsShaking,
    handleBoxClick,
    continueGame,
    quitGame,
    startGame,
    resetGame,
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
