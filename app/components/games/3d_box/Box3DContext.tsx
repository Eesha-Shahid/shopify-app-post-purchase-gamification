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
}

export const Box3DProvider: FC<Box3DProviderProps> = ({ children }) => {
  //* Game's initial states
  const [chances, setChances] = useState<number>(3);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [boxAnimationActive, setBoxAnimationActive] = useState<boolean>(false);

  //* Box shaking states
  const [shakeCount, setShakeCount] = useState<number>(0);
  const [requiredShakes, setRequiredShakes] = useState<number>(0);
  const [isShaking, setIsShaking] = useState<boolean>(false);

  //* Gold brick states
  const [showGoldBrick, setShowGoldBrick] = useState<boolean>(false);
  const [showWinModal, setShowWinModal] = useState<boolean>(false);
  const [goldBrickPositions, setGoldBrickPositions] = useState<boolean[]>([]);

  //* Probability for gold brick to appear
  const generateGoldBrickProbability = () => {
    // Generate probability for each of the 3 chances
    let positions = [];

    // Ensure at least some variation in outcomes
    // TEMPORARY: Higher probability for testing - 80% chance of at least one gold
    // 20% chance all empty, 50% chance one gold, 25% chance two gold, 5% chance three gold
    const outcomeRoll = Math.random();

    if (outcomeRoll < 0.2) {
      // All empty
      positions = [false, false, false];
    } else if (outcomeRoll < 0.7) {
      // One gold brick - random position
      positions = [false, false, false];
      const randomIndex = Math.floor(Math.random() * 3);
      positions[randomIndex] = true;
    } else if (outcomeRoll < 0.95) {
      // Two gold bricks - random positions
      positions = [false, false, false];
      const firstIndex = Math.floor(Math.random() * 3);
      let secondIndex = Math.floor(Math.random() * 3);
      while (secondIndex === firstIndex) {
        secondIndex = Math.floor(Math.random() * 3);
      }
      positions[firstIndex] = true;
      positions[secondIndex] = true;
    } else {
      // All three gold bricks (very rare)
      positions = [true, true, true];
    }

    setGoldBrickPositions(positions);
    console.log("Gold brick positions generated:", positions);
    return positions;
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
          const hasGoldBrick = goldBrickPositions[currentAttempt];

          console.log(
            `Attempt ${
              currentAttempt + 1
            } (index ${currentAttempt}), Has gold brick:`,
            hasGoldBrick,
          );
          console.log("Current goldBrickPositions array:", goldBrickPositions);

          if (hasGoldBrick) {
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
    const positions = generateGoldBrickProbability(); // Generate and get probabilities when game starts
    console.log("Game started with positions:", positions);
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
