import { createContext, useContext, useMemo, useState } from "react";
import { SPIN_PRIZES } from "./spinConfig";
import type { SpinContextType } from "./types";

const SpinContext = createContext<SpinContextType | null>(null);

// Calculates the winning prize from the final wheel rotation and pointer position.
const getWinningPrize = (rotation: number) => {
  const segmentAngle = 360 / SPIN_PRIZES.length;
  const normalizedRotation = ((rotation % 360) + 360) % 360;
  const shiftedPointerAngle = (360 - normalizedRotation) % 360;
  const segmentIndex =
    Math.floor(shiftedPointerAngle / segmentAngle) % SPIN_PRIZES.length;

  return SPIN_PRIZES[segmentIndex];
};

export function SpinProvider({ children }: { children: React.ReactNode }) {
  // Game credit count shown in the header.
  const [credits, setCredits] = useState(3);

  // Wheel rotation value in degrees.
  const [rotation, setRotation] = useState(0);

  // Locks input while wheel animation is running.
  const [isSpinning, setIsSpinning] = useState(false);

  // Controls reveal modal visibility.
  const [showModal, setShowModal] = useState(false);

  // Stores the currently won prize data.
  const [currentPrize, setCurrentPrize] = useState<typeof SPIN_PRIZES[number] | null>(null);

  // Starts the spin flow.
  const handleSpin = () => {
    if (isSpinning || credits <= 0) {
      return;
    }

    setIsSpinning(true);

    // Random rotation: 5-8 full spins.
    const extraSpins = 5 + Math.floor(Math.random() * 4);
    const segmentAngle = 360 / SPIN_PRIZES.length;
    const targetSegmentIndex = Math.floor(Math.random() * SPIN_PRIZES.length);
    const safeBoundaryOffset = Math.min(2, segmentAngle / 4);
    const targetWithinSegment =
      targetSegmentIndex * segmentAngle +
      safeBoundaryOffset +
      Math.random() * (segmentAngle - safeBoundaryOffset * 2);
    const desiredRotationMod = (360 - targetWithinSegment) % 360;
    const currentRotationMod = ((rotation % 360) + 360) % 360;
    const rotationDeltaToTarget =
      (desiredRotationMod - currentRotationMod + 360) % 360;
    const nextRotation = rotation + extraSpins * 360 + rotationDeltaToTarget;

    setRotation(nextRotation);

    // Reveal prize exactly when spin animation finishes.
    setTimeout(() => {
      setIsSpinning(false);
      setCurrentPrize(getWinningPrize(nextRotation));
      setCredits((previousCredits) => previousCredits - 1);
      setShowModal(true);
    }, 4000);
  };

  // Closes the modal and preserves the cooldown before next spin.
  const handlePlayAgain = () => {
    setShowModal(false);

    setTimeout(() => {}, 300);
  };

  // Memoizes context to avoid unnecessary re-renders in consumers.
  const value = useMemo(
    () => ({
      prizes: SPIN_PRIZES,
      credits,
      rotation,
      isSpinning,
      showModal,
      currentPrize,
      handleSpin,
      handlePlayAgain,
    }),
    [credits, rotation, isSpinning, showModal, currentPrize],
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
