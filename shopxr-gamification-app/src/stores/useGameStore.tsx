import { create } from "zustand";
// import { getGameData, startGameSession } from "@src/api";
// import { addPrizeWon } from "@src/api/game";
import type { IPrize, IWidgetSettings } from "@src/types";
import { ScreenPosition } from "@src/constants/enums";

interface GameState {
  gameData: {
    loading: boolean;
    error?: string | null;
  };
  gameSession: {
    status?: "idle" | "loading" | "playing";
    error?: string | null;
  };
  initialized: boolean;
  remainingCredit: number | null;
  prizes: IPrize[];
  currentPrize: IPrize | null;
  widgetSettings: IWidgetSettings | null;
  playCount: number | null;
  selectedGame: number | null;
  expired: boolean;

  fetchGameData: () => Promise<void>;
  startGameSession: () => Promise<{ success: boolean }>;
  addPrizeWon: (
    prizeID: number,
  ) => Promise<{ success: boolean; prize?: IPrize }>;
  endGameSession: () => Promise<void>;
  setState: (
    partial: Partial<GameState> | ((state: GameState) => Partial<GameState>),
  ) => void;
}

export const useGameStore = create<GameState>((set) => ({
  gameData: {
    loading: true,
    error: null,
  },
  gameSession: {
    status: "idle",
    error: null,
  },
  initialized: false,
  remainingCredit: null,
  prizes: [],
  currentPrize: null,
  widgetSettings: null,
  playCount: null,
  selectedGame: null,
  expired: false,

  setState: (partial) =>
    set((state) =>
      typeof partial === "function"
        ? { ...state, ...partial(state) }
        : { ...state, ...partial },
    ),

  fetchGameData: async () => {
    set({ gameData: { loading: true, error: null } });
    // const game = await getGameData();

    // if (game.error) {
    //   set({ gameData: { loading: false, error: game.error as string } });
    // } else {
      // const { gameDetails, widgetSettings } = game.data;
      const gameDetails = {
        selectedGame: 6,
        remainingCredit: 10, 
        prizes: [
          {
            id: 1,
            type: 1,
            name: "Dummy Coupon",
            discountCode: "FREE30%OFF",
            winningProbability: { mode: 1, value: 30 },
            imageFile: null,
          },
          {
            id: 2,
            type: 4,
            name: "No Prize",
            winningProbability: { mode: 1, value: 60 },
            imageFile: null,
          },
          {
            id: 3,
            type: 3,
            name: "Custom Surprise",
            winningProbability: { mode: 1, value: 10 },
            imageFile: null,
          },
        ],
        playCount: 10,
        expired: false
      }
      const widgetSettings = {
        creditPerAmount: 10,
        iconDisplay: true,
        iconBg: "#000000",
        iconColor: "#ffffff",
        position: ScreenPosition.Right,
        verticalPosVal: 20,
        horizontalPosVal: 20
      }
      console.log({
        gameDetails, widgetSettings
      })
      set({
        selectedGame: gameDetails.selectedGame,
        remainingCredit: gameDetails.remainingCredit,
        prizes: gameDetails.prizes,
        playCount: gameDetails.playCount,
        expired: gameDetails.expired,
        gameData: {
          loading: false,
        },
        widgetSettings: {
          creditPerAmount: widgetSettings.creditPerAmount,
          iconDisplay: widgetSettings?.iconDisplay,
          iconBg: widgetSettings ? widgetSettings.iconBg : "#000000",
          iconColor: widgetSettings ? widgetSettings.iconColor : "#ffffff",
          position: widgetSettings
            ? widgetSettings.position
            : ScreenPosition.Right,
          verticalPosVal: widgetSettings
            ? Number(widgetSettings.verticalPosVal)
            : 25,
          horizontalPosVal: widgetSettings
            ? Number(widgetSettings.horizontalPosVal)
            : 25,
        },
      });
    // }
  },

  startGameSession: async () => {
    set({ gameSession: { status: "loading" } });
    // const game = await startGameSession();

    // if (game.error) {
    //   set({ gameSession: { status: "idle", error: game.error as string } });
    //   return { success: false }
    // } else {
      const data = {
        remainingCredit: 10,
        playCount: 10,
        expired: false,
        prizes: [
          {
            id: 1,
            type: 1,
            name: "Dummy Coupon",
            discountCode: "FREE30%OFF",
            winningProbability: { mode: 1, value: 30 },
            imageFile: null,
          },
          {
            id: 2,
            type: 4,
            name: "No Prize",
            winningProbability: { mode: 1, value: 60 },
            imageFile: null,
          },
          {
            id: 3,
            type: 3,
            name: "Custom Surprise",
            winningProbability: { mode: 1, value: 10 },
            imageFile: null,
          },
        ],
        selectedGame: 6,
        currentPrize: {
          id: 1,
          type: 1,
          name: "Dummy Coupon",
          discountCode: "FREE30%OFF",
          winningProbability: { mode: 1, value: 30 },
          imageFile: null,
        },
      }
      const {
        remainingCredit,
        playCount,
        expired,
        prizes,
        selectedGame,
        currentPrize,
      } = data;
      set((state) => ({
        initialized: state.selectedGame === selectedGame ? true : false,
        remainingCredit,
        selectedGame: selectedGame,
        playCount,
        expired,
        prizes,
        currentPrize,
        gameSession: { status: "playing" },
      }));
      return { success: !expired }
    // }
  },

  addPrizeWon: async (
    prizeID: number,
  ): Promise<{ success: boolean; prize?: IPrize }> => {
    set({ gameSession: { status: "loading" } });
    const prize = {
          id: 1,
          type: 1,
          name: "Dummy Coupon",
          discountCode: "FREE30%OFF",
          winningProbability: { mode: 1, value: 30 },
          imageFile: null,
        }
    set({ 
      gameSession: { status: 'playing' },
      currentPrize: prize
    })
    return { success: true, prize: prize }; 
    // return 
    // const prize = await addPrizeWon(prizeID);
    // if (prize.error) {
    //   set({ gameSession: { error: prize.error } });
    //   return { success: false };
    // } else if (prize.data) {
    //   if (!prize.data.success) {
    //     if (prize.data.expired) {
    //       set({ expired: prize.data.expired });
    //       return { success: false };
    //     }
    //   } else {
    //     set({
    //       gameSession: { status: "playing" },
    //       currentPrize: prize.data.prize,
    //     });
    //     return { success: true, prize: prize.data.prize };
    //   }
    // }
    // return { success: false };
  },

  endGameSession: async () => {
    await set({ initialized: false });
  },
}));
