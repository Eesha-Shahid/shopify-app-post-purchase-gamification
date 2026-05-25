import { createContext, useContext, useMemo, useState } from "react";
import { SPIN_PRIZES } from "./spinConfig";
import { SpinContextType, GameState, SpinProviderProps, SpinPrize } from "./types";
import { generateRandomPrize } from "app/utils/game";

const SpinContext = createContext<SpinContextType | null>(null);

export const SpinProvider: React.FC<SpinProviderProps> = ({
  children,
  prizes,
  playCount,
  widgetSettings,
}: SpinProviderProps) => {
  // Game credit count shown in the header.
  const [credits, setCredits] = useState(3);

  // Wheel rotation value in degrees.
  const [rotation, setRotation] = useState(0);

  // Stores game state
  const [gameState, setGameState] = useState<GameState>(GameState.Idle);

  // Stores the currently won prize data.
  const [currentPrize, setCurrentPrize] = useState<SpinPrize | null>(null);

  const wheelPrizes = SPIN_PRIZES(prizes);

  // Starts the spin flow.
  const handleSpin = () => {
    if (gameState === GameState.Spinning || credits <= 0) {
      return;
    }

    setGameState(GameState.Spinning);

    // Generate weighted/random prize FIRST.
    const generatedPrize = generateRandomPrize(prizes, playCount);
    const winningPrize = wheelPrizes.find(prize => prize.id === generatedPrize.id)

    // Find wheel segment for that prize.
    const targetSegmentIndex = wheelPrizes.findIndex(
      (prize: SpinPrize) => prize.id === winningPrize?.id,
    );

    if (targetSegmentIndex === -1) {
      return;
    }

    // Random rotation: 5-8 full spins.
    const extraSpins = 5 + Math.floor(Math.random() * 4);

    const segmentAngle = 360 / wheelPrizes.length;

    // Random position INSIDE the target segment.
    const safeBoundaryOffset = Math.min(2, segmentAngle / 4);

    const targetWithinSegment =
      targetSegmentIndex * segmentAngle +
      safeBoundaryOffset +
      Math.random() * (segmentAngle - safeBoundaryOffset * 2);

    const desiredRotationMod = (360 - targetWithinSegment) % 360;

    const currentRotationMod = ((rotation % 360) + 360) % 360;

    const rotationDeltaToTarget =
      (desiredRotationMod - currentRotationMod + 360) % 360;

    const nextRotation =
      rotation + extraSpins * 360 + rotationDeltaToTarget;

    setRotation(nextRotation);


    // Reveal prize exactly when spin animation finishes.
    setTimeout(() => {
      if (winningPrize) {
        setCurrentPrize(winningPrize);
        setCredits((previousCredits) => previousCredits - 1);
        setGameState(GameState.PrizeRevealed)
      }
    }, 4000);
  };

  // Closes the modal and preserves the cooldown before next spin.
  const handlePlayGame = () => {
    setGameState(GameState.Started);
    // setTimeout(() => {}, 300);
  };

  // Memoizes context to avoid unnecessary re-renders in consumers.
  const value = useMemo(
    () => ({
      prizes: wheelPrizes,
      credits,
      rotation,
      gameState,
      currentPrize,
      handleSpin,
      handlePlayGame,
    }),
    [credits, rotation, gameState, currentPrize],
  );

  return <SpinContext.Provider value={value}>{children}</SpinContext.Provider>;
}

export const useSpin = () => {
  // custom hook.
  const context = useContext(SpinContext);

  if (!context) {
    throw new Error("useSpin must be used within SpinProvider");
  }

  return context;
};
