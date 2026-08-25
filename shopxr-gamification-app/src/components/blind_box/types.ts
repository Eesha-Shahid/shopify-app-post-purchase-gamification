import type { IPrize } from "@src/types";
import type { ReactNode } from "react";

/* ---------- Base Types ---------- */
export type GamePhase =
  | "initial"
  | "boxSelected"
  | "prizeRevealed"
  | "gameOver";

export interface GameState {
  gameStart: boolean;
  gamePhase: GamePhase;
  selectedBoxIndex: number;
  isAnimating: boolean;
}

export type GameAction =
  | { type: "SELECT_BOX"; payload: number }
  | { type: "REVEAL_PRIZE"; payload: IPrize }
  | { type: "START_GAME" }
  | { type: "RESET_GAME" }
  | { type: "SET_ANIMATING"; payload: boolean };

export interface BlindBoxContextType extends GameState {
  prizes: IPrize[];
  selectBox: (boxIndex: number) => void;
  handleStartGame: () => void;
  setAnimating: (isAnimating: boolean) => void;
  getPrizeInfo: (prize: IPrize) => PrizeInfo;
  dimensions: { width: number; height: number };
}

export interface PrizeInfo {
  prize: IPrize;
  text: string;
  imageUrl: string;
}

/* ---------- Props ---------- */
export interface BlindBoxProviderProps {
  children: ReactNode;
}

export interface TreasureBoxProps {
  index: number;
  isSelected: boolean;
  onClick: (index: number) => void;
  disabled: boolean;
  boxRef: (el: HTMLDivElement | null) => void;
  dimensions: { width: number; height: number };
  closedBoxImg: string;
}