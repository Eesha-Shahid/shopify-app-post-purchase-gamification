import type { IPrize } from "@src/types";

export type GameState = 'idle' | 'validating' | 'spinning' | 'opening' | "reward";

export interface PrizeInfo {
  prize: IPrize;
  text: string;
  imageUrl: string;
}

export interface GameContextType {
  // Game states
  gameState: GameState;
  setGameState: (state: GameState) => void;
  isMobile: boolean;
  currentHeight: number;

  // Prize states
  currentPrize: IPrize | null;

  // Game Functions
  spin: () => void;
  startGame: () => void;
  getPrizeInfo: (prize: IPrize) => PrizeInfo;
}
