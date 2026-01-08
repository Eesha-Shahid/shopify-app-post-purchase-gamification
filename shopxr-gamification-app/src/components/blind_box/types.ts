import type { IPrize } from "@src/types";
import type { ReactNode } from "react";

/* ---------- Base Types ---------- */
export type GamePhase =
  | "initial"
  | "boxSelected"
  | "prizeRevealed"
  | "gameOver";
  
export interface PrizeDetail {
  name: string;
  description: string;
}

export interface GameState {
  totalChances: number;
  gameStart: boolean;
  remainingChances: number;
  currentPrize: IPrize | null;
  gamePhase: GamePhase;
  selectedBoxIndex: number;
  isAnimating: boolean;
  prizesWon: number[],
}

export type GameAction =
  | { type: "SELECT_BOX"; payload: number }
  | { type: "REVEAL_PRIZE"; payload: IPrize }
  | { type: "PLAY_AGAIN" }
  | { type: "START_GAME" }
  | { type: "RESET_GAME" }
  | { type: "SET_ANIMATING"; payload: boolean }
  | { type: "GAME_OVER" };

export interface BlindBoxContextType extends GameState {
  PRIZE_DETAILS: Record<number, PrizeDetail>;
  prizes: IPrize[];
  selectBox: (boxIndex: number) => void;
  playAgain: () => void;
  resetGame: () => void;
  startGame: () => void;
  setAnimating: (isAnimating: boolean) => void;
}

/* ---------- Props ---------- */
export interface BlindBoxProviderProps {
  children: ReactNode;
}

export interface GameOverModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayAgain: () => void;
}

export interface TreasureBoxProps {
  index: number;
  isSelected: boolean;
  onClick: (index: number) => void;
  disabled: boolean;
  boxRef: (el: HTMLDivElement | null) => void;
}