import { create } from "zustand";
import { getGameData, startGameSession } from "@src/api";
import { addPrizeWon } from "@src/api/game";
import type { IPrize, IWidgetSettings } from "@src/types";
import { ScreenPosition } from "@src/constants/enums";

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
  widgetSettings: IWidgetSettings | null;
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
  widgetSettings: null,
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
    set({ gameData: { loading: true, error: null } });

    // 🔹 Dummy prizes
    const dummyPrizes: IPrize[] = [
      {
        id: 1,
        type: 1,
        name: "10% OFF Coupon",
        message: "You won a discount!",
        winningProbability: {
          mode: 1,
          value: 0,
        },
        imageFile: null,
        discountCode: "SAVE10",
      },
      {
        id: 2,
        type: 2,
        name: "Free IPhone",
        message: "Enjoy your free item!",
        winningProbability: {
          mode: 1,
          value: 100,
        },
        imageFile: {
          id: "1",
          url: "https://www.freeiconspng.com/uploads/apple-iphone-x-pictures-5.png"
        },
        products: [101, 102],
      },
      {
        id: 3,
        type: 3,
        name: "Better Luck Next Time",
        message: "Try again!",
        winningProbability: {
          mode: 1,
          value: 0,
        },
        imageFile: null,
      },
    ];

    // 🔹 Simulated game response
    const dummyGameDetails = {
      selectedGame: 3,
      remainingCredit: 50,
      prizes: dummyPrizes,
      playCount: 0,
      expired: false,
    };

    const dummyWidgetSettings: IWidgetSettings = {
      creditPerAmount: 100,
      iconDisplay: true,
      iconBg: "#000000",
      iconColor: "#ffffff",
      position: ScreenPosition.Right,
      verticalPosVal: 25,
      horizontalPosVal: 25,
    };

    // 🔹 Set state
    set({
      selectedGame: dummyGameDetails.selectedGame,
      remainingCredit: dummyGameDetails.remainingCredit,
      prizes: dummyGameDetails.prizes,
      playCount: dummyGameDetails.playCount,
      expired: dummyGameDetails.expired,
      gameData: {
        loading: false,
        error: null,
      },
      widgetSettings: dummyWidgetSettings,
    });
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
