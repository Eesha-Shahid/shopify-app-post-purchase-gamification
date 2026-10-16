import { ReactNode } from "react";
import { IPrize, IScopedResource } from "app/definitions/types";
import { IWidgetSettings } from "../types";

export type GameState = 'idle' | 'spinning' | 'opening' | "reward";

export interface GameContextType {
  // Game states
  chances: number;
  gameState: GameState;
  initialized: boolean;
  setGameState: (state: GameState) => void;
  
  widgetSettings: (IWidgetSettings & { 
    creditPerAmount: number;
    scopeType?: "ALL" | "SPECIFIC";
    scopedResources?: IScopedResource[] | null;
  }) | null;
  prizes: IPrize[];

  // Prize states
  PRIZE_DETAILS: Record<number, PrizeDetail>;
  currentPrize: IPrize | null;

  // Game Functions
  spin: () => void;
  startGame: () => void;
  resetGame: () => void;
}

export interface GachaponProviderProps {
  children: ReactNode;
  prizes: IPrize[];
  playCount: number;
  widgetSettings: (IWidgetSettings & { 
    creditPerAmount: number;
    scopeType?: "ALL" | "SPECIFIC";
    scopedResources?: IScopedResource[] | null;
  }) | null;
}

export interface PrizeDetail {
  name: string;
  description: string;
}