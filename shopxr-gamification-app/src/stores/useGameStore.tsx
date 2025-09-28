import { create } from "zustand";
import { getGameData, startGameSession } from "@src/api";
import { addPrizeWon } from "@src/api/game";

interface GameState {
  gameData: {
    loading: boolean;
    error?: string | null;
  }
  gameSession: {
    status?: 'idle' | 'loading' | 'playing'
    error?: string | null;
  }
  initialized: boolean;
  remainingCredit: number | null;
  prizes: any[];
  playCount: number | null;
  selectedGame: number | null;
  expired: boolean;

  fetchGameData: () => Promise<void>;
  startGameSession: () => Promise<void>;
  addPrizeWon: (prizeID: number) => Promise<void>;
  endGameSession: () => Promise<void>;
  setState: (
    partial: Partial<GameState> | ((state: GameState) => Partial<GameState>)
  ) => void;

}

export const useGameStore = create<GameState>((set) => ({
  gameData: {
    loading: true,
    error: null
  },
  gameSession: {
    status: 'idle',
    error: null
  },
  initialized: false,
  remainingCredit: null,
  prizes: [],
  playCount: null,
  selectedGame: null,
  expired: false,

  setState: (partial) =>
    set((state) =>
      typeof partial === "function"
        ? { ...state, ...partial(state) }
        : { ...state, ...partial }
    ),

  fetchGameData: async () => {
    set({ gameData: { loading: true, error: null }});
    const game = await getGameData();

    if (game.error) {
      set({ gameData: { loading: false, error: game.error as string }});
    } else {
      set({
        selectedGame: game.data.selectedGame,
        remainingCredit: game.data.remainingCredit,
        prizes: game.data.prizes,
        playCount: game.data.playCount,
        expired: game.data.expired,
        gameData: {
          loading: false,
        }
      });
    }
  },

  startGameSession: async () => {
    set({ gameSession: { status: 'loading' }})
    const game = await startGameSession();    

    if (game.error) {
      set({ gameSession: { status: 'idle', error: game.error as string }});
    } else {
      set((state) => ({
        initialized: true,
        remainingCredit: (game.data.remainingCredit ?? state.remainingCredit),
        playCount: (game.data.playCount ?? state.playCount),
        gameSession: { status: 'playing' },
      }));
    }
  },

  addPrizeWon: async(prizeID: number) => {
    const prize = await addPrizeWon(prizeID)
    if (prize.error) {
      set({ gameSession: { error: prize.error } })
    }
  },

  endGameSession: async() => {
    await set({ initialized: false })
  }
}));
