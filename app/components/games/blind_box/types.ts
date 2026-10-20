import { IPrize, IScopedResource } from "app/definitions/types";
import { ReactNode } from "react";
import { IWidgetSettings } from "../types";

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
  remainingChances: number;
  currentPrize: IPrize | null;
  gamePhase: GamePhase;
  selectedBoxIndex: number;
  isAnimating: boolean;
  initialized: boolean;
}

export type GameAction =
  | { type: "INITIALIZE" }
  | { type: "SELECT_BOX"; payload: number }
  | { type: "REVEAL_PRIZE"; payload: IPrize }
  | { type: "PLAY_AGAIN" }
  | { type: "RESET_GAME" }
  | { type: "SET_ANIMATING"; payload: boolean }
  | { type: "GAME_OVER" };

export interface BlindBoxContextType extends GameState {
  PRIZE_DETAILS: Record<number, PrizeDetail>;
  prizes: IPrize[];
  widgetSettings: (IWidgetSettings & { 
    creditPerAmount: number;
    scopeType?: "ALL" | "SPECIFIC";
    scopedResources?: IScopedResource[] | null;
  }) | null;
  selectBox: (boxIndex: number) => void;
  revealPrize: () => void;
  playAgain: () => void;
  resetGame: () => void;
  startGame: () => void;
  setAnimating: (isAnimating: boolean) => void;
}

/* ---------- Props ---------- */
export interface BlindBoxProviderProps {
  children: ReactNode;
  prizes: IPrize[];
  playCount: number;
  widgetSettings: IWidgetSettings & { 
    creditPerAmount: number;
    scopeType?: "ALL" | "SPECIFIC";
    scopedResources?: IScopedResource[] | null;
  } | null;
}

export interface BlindBoxProps {
  prizes: IPrize[];
  playCount: number;
}
export interface TreasureBoxProps {
  index: number;
  isSelected: boolean;
  onClick: (index: number) => void;
  disabled: boolean;
  boxRef: (el: HTMLDivElement | null) => void;
  closedBoxImg: string;
}
