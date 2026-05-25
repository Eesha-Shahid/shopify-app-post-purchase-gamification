import { ReactNode } from "react";
import { IPrize } from "app/definitions/types";
import { IWidgetSettings } from "../types";

export type SpinPrize = IPrize & {
  color: string;
  message: string;
  label: string;
  icon: string;
  iconImage: string | null;
};

export enum GameState {
  Idle = "idle",
  Started = "started",
  Spinning = "spinning",
  PrizeRevealed = "prizeRevealed",
}

export interface SpinContextType {
  prizes: SpinPrize[];
  credits: number;
  rotation: number;
  gameState: GameState;
  currentPrize: SpinPrize | null;
  handleSpin: () => void;
  handlePlayGame: () => void;
}

export interface SpinProviderProps {
  children: ReactNode;
  prizes: IPrize[];
  playCount: number;
  widgetSettings: (IWidgetSettings & { creditPerAmount: number }) | null;
}