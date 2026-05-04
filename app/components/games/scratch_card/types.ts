import { IPrize } from "app/definitions/types";
import { IWidgetSettings } from "../types";

/* ---------- Base Types ---------- */
export interface Prize {
  name: string;
  icon: string;
  probability: number;
  color: string;
}

export type GameState = "ready" | "scratching" | "revealed" | "gameover";

export interface ScratchGameContextType {
  remainingChances: number;
  currentPrize: PrizeDisplay | null;
  isScratchedEnough: boolean;
  gameState: GameState;
  scratchPercentage: number;
  setScratchPercentage: (percentage: number) => void;
  startNewGame: () => void;
  finishScratch: () => void;
  resetGame: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  prizes: IPrize[];
  widgetSettings: IWidgetSettings & { creditPerAmount: number } | null;
}

export interface PrizeDisplay {
  type: number;
  discountCode: string | null;
  icon: string;
  iconImage: string | null;
  name: string;
  message: string;
  image: string | null;
}

export interface AudioHook {
  playSound: () => void;
  stopSound: () => void;
}

/* ---------- Props ---------- */
export interface ScratchOverlayProps {
  onScratchUpdate: (percentage: number) => void;
}