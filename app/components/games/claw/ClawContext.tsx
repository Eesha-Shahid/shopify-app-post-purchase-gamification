import React, { createContext, useContext, useState, ReactNode } from "react";
import { getRandomPrize, Prize } from "./prizeLogic";

export type GameStage = "playing" | "grabbing" | "revealing" | "gameOver";

export interface ClawPosition {
  x: number;
  y: number;
}

export interface Ball {
  x: number;
  y: number;
  id: string;
  index: number;
}

export interface ClawGameContextType {
  gameStage: GameStage;
  clawPosition: ClawPosition;
  remainingAttempts: number;
  currentPrize: Prize | null;
  wonPrizes: Prize[];
  isClawDescending: boolean;
  showPrizeReveal: boolean;
  fixedBallPositions: Ball[];
  clawGrabPosition: number;
  grabbedBall: Ball | null;
  moveClaw: (direction: "left" | "right") => void;
  grabPrize: () => Promise<void>;
  closePrizeReveal: () => void;
  resetGame: () => void;
}

export const ClawGameContext = createContext<ClawGameContextType | undefined>(
  undefined,
);

interface ClawGameProviderProps {
  children: ReactNode;
}

export const ClawGameProvider: React.FC<ClawGameProviderProps> = ({
  children,
}) => {
  const [gameStage, setGameStage] = useState<GameStage>("playing");
  const [clawPosition, setClawPosition] = useState<ClawPosition>({
    x: 50,
    y: 20,
  });
  const [remainingAttempts, setRemainingAttempts] = useState<number>(3);
  const [currentPrize, setCurrentPrize] = useState<Prize | null>(null);
  const [wonPrizes, setWonPrizes] = useState<Prize[]>([]);
  const [isClawDescending, setIsClawDescending] = useState<boolean>(false);
  const [showPrizeReveal, setShowPrizeReveal] = useState<boolean>(false);
  const [clawGrabPosition, setClawGrabPosition] = useState<number>(20);
  const [grabbedBall, setGrabbedBall] = useState<Ball | null>(null);

  // Fixed ball positions that don't change
  const [fixedBallPositions] = useState<Ball[]>(() => {
    const balls: Ball[] = [];
    const ballsPerRow = [14, 10, 8, 6, 8];

    ballsPerRow.forEach((count, rowIndex) => {
      const bottomOffset = 10 + rowIndex * 18;
      const startX = 8;
      const spacing = 84 / (count - 1);

      for (let i = 0; i < count; i++) {
        const baseX = startX + i * spacing;
        const randomOffset = (Math.random() - 0.5) * 6;
        const x = Math.max(5, Math.min(95, baseX + randomOffset));

        balls.push({
          x: x,
          y: bottomOffset,
          id: `ball-${rowIndex}-${i}`,
          index: rowIndex * 12 + i,
        });
      }
    });

    return balls;
  });

  // Check if claw collides with any ball and return the ball
  const checkCollision = (clawX: number, clawY: number): Ball | null => {
    const tolerance = 6; // How close claw needs to be to ball

    for (const ball of fixedBallPositions) {
      // Ball positions: x is in percentage, y is in pixels from bottom
      // Claw position: x is in percentage, y is in percentage from top

      // Convert ball Y from pixels-from-bottom to percentage-from-top
      const gameAreaHeight = 320; // h-80 = 320px
      const ballYFromTop = ((gameAreaHeight - ball.y) / gameAreaHeight) * 100;

      const distanceX = Math.abs(clawX - ball.x);
      const distanceY = Math.abs(clawY - ballYFromTop);

      if (distanceX <= tolerance && distanceY <= tolerance) {
        return ball; // Return the ball that was hit
      }
    }
    return null;
  };

  const moveClaw = (direction: "left" | "right"): void => {
    if (gameStage !== "playing") return;

    setClawPosition((prev) => {
      const newPos = { ...prev };
      const step = 10;

      switch (direction) {
        case "left":
          newPos.x = Math.max(10, prev.x - step);
          break;
        case "right":
          newPos.x = Math.min(90, prev.x + step);
          break;
      }
      return newPos;
    });
  };

  const grabPrize = async (): Promise<void> => {
    if (gameStage !== "playing" || remainingAttempts <= 0) return;

    setGameStage("grabbing");
    setIsClawDescending(true);
    setGrabbedBall(null); // Reset grabbed ball

    // Find the target position first (where the claw will stop)
    let targetY = clawPosition.y;
    let hitBall: Ball | null = null;
    const maxY = 90; // Bottom of game area
    const stepSize = 1; // Check every 1% increment

    // Pre-calculate where claw should stop
    for (let checkY = clawPosition.y; checkY <= maxY; checkY += stepSize) {
      const ball = checkCollision(clawPosition.x, checkY);
      if (ball) {
        targetY = checkY;
        hitBall = ball;
        break;
      }
    }

    // If no collision found, go to bottom
    if (!hitBall) {
      targetY = maxY;
    }

    // Set target position for smooth animation
    setClawGrabPosition(targetY);

    // Wait for claw to reach target position (animation duration)
    await new Promise<void>((resolve) => setTimeout(resolve, 1500));

    // Only NOW set the grabbed ball (when claw has reached the position)
    if (hitBall) {
      setGrabbedBall(hitBall);
    }

    // Short pause to show grab
    await new Promise<void>((resolve) => setTimeout(resolve, 300));

    if (hitBall) {
      // Pick a random prize and show reveal
      const prize = getRandomPrize();
      setCurrentPrize(prize);

      // Simulate claw ascending with ball
      setIsClawDescending(false);
      setClawGrabPosition(clawPosition.y);
      await new Promise<void>((resolve) => setTimeout(resolve, 1000));

      // Show prize reveal
      setShowPrizeReveal(true);
      setGameStage("revealing");

      // Decrease attempts
      setRemainingAttempts((prev) => prev - 1);
    } else {
      // No collision - bounce back up
      setIsClawDescending(false);
      setClawGrabPosition(clawPosition.y);
      await new Promise<void>((resolve) => setTimeout(resolve, 1000));

      // Return to playing state without decreasing attempts
      setGameStage("playing");
    }
  };

  const closePrizeReveal = (): void => {
    // Add the prize to won prizes only when modal is closed
    if (currentPrize) {
      setWonPrizes((prev) => [...prev, currentPrize]);
    }

    setShowPrizeReveal(false);
    setCurrentPrize(null);
    setGrabbedBall(null); // Clear grabbed ball

    if (remainingAttempts <= 0) {
      setGameStage("gameOver");
    } else {
      setGameStage("playing");
    }
  };

  const resetGame = (): void => {
    setGameStage("playing");
    setClawPosition({ x: 50, y: 20 });
    setRemainingAttempts(3);
    setCurrentPrize(null);
    setWonPrizes([]);
    setIsClawDescending(false);
    setShowPrizeReveal(false);
    setClawGrabPosition(20);
    setGrabbedBall(null);
  };

  const contextValue: ClawGameContextType = {
    gameStage,
    clawPosition,
    remainingAttempts,
    currentPrize,
    wonPrizes,
    isClawDescending,
    showPrizeReveal,
    fixedBallPositions,
    clawGrabPosition,
    grabbedBall,
    moveClaw,
    grabPrize,
    closePrizeReveal,
    resetGame,
  };

  return (
    <ClawGameContext.Provider value={contextValue}>
      {children}
    </ClawGameContext.Provider>
  );
};

export const useClawGame = (): ClawGameContextType => {
  const context = useContext(ClawGameContext);
  if (!context) {
    throw new Error("useClawGame must be used within ClawGameProvider");
  }
  return context;
};
