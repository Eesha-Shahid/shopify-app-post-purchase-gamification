import type { IPrize } from "@src/types";
import type { ReactNode } from "react";

/* ---------- Base Types ---------- */
export interface Box3DContextType {
  // Game states
  chances: number;
  gameStarted: boolean;
  gameOver: boolean;
  boxAnimationActive: boolean;
  prizes: IPrize[];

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


/* ---------- Props ---------- */
export interface Box3DProviderProps {
  children: ReactNode;
}