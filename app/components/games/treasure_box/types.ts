import { IGameVisuals, IPrize, IScopedResource } from "app/definitions/types";
import { ReactNode } from "react";
import { IWidgetSettings } from "../types";

/* ---------- Base Types ---------- */
export type GamePhase = "initial" | "boxSelected" | "gameOver";

export interface GameState {
  chances: number;
  gamePhase: GamePhase;
  selectedBox: number | null;
  boxResults: (IPrize | null)[];
  initialized: boolean;
}

export type GameAction =
  | { type: "INITIALIZE" }
  | { type: "SELECT_BOX"; boxIndex: number; result: IPrize }
  | { type: "PLAY_AGAIN" }
  | { type: "CLOSE_GAME" }
  | { type: "RESTART_GAME" }
  | { type: "CLOSE_MODAL" };

export interface PrizeInfo {
  prize: IPrize;
  text: string;
  imageUrl: string;
}

export interface GameContextType {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
}

export interface TreasureLogicReturn {
  generatePrize: () => IPrize;
  getPrizeInfo: (prize: IPrize) => PrizeInfo;
}

/* ---------- Props ---------- */
export interface GameProviderProps {
  children: ReactNode;
}

export interface TreasureBoxGameProps {
  prizes: IPrize[];
  playCount: number;
  widgetSettings: IWidgetSettings & { 
    creditPerAmount: number;
    scopeType?: "ALL" | "SPECIFIC";
    scopedResources?: IScopedResource[] | null;
  } | null;
  gameVisuals?: IGameVisuals;
}