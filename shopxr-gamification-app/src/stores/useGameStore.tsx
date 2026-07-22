import { create } from "zustand";
import { getGameData, startGameSession } from "@src/api";
import { claimGamePrize } from "@src/api/game";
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
  claimGamePrize: (
  ) => Promise<{ success: boolean; prize?: IPrize }>;
  setState: (
    partial: Partial<GameState> | ((state: GameState) => Partial<GameState>),
  ) => void;
}

export const useGameStore = create<GameState>((set, get) => ({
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
    const game = await getGameData();

    if (game.error) {
      set({ gameData: { loading: false, error: game.error as string } });
    } else {
      const { gameDetails, widgetSettings } = game.data;
      set({
        selectedGame: gameDetails.selectedGame,
        remainingCredit: gameDetails.remainingCredit,
        expired: gameDetails.expired,
        gameData: {
          loading: false,
        },
        widgetSettings: {
          creditPerAmount: widgetSettings.creditPerAmount,
          iconDisplay: widgetSettings ? widgetSettings.iconDisplay : "enabled",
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
    }
  },

  startGameSession: async () => {
    set({ gameSession: { status: "loading" } });
    const game = await startGameSession();

    if (game.error) {
      set({ gameSession: { status: "idle", error: game.error as string } });
      return { success: false };
    } else {
      const {
        remainingCredit,
        expired,
        selectedGame,
        prizes
      } = game.data;
      set((state) => ({
        initialized: state.selectedGame === selectedGame ? true : false,
        gameSession: { status: "playing" },
        remainingCredit,
        selectedGame,
        expired,
        prizes,
        currentPrize: null
      }));
      return { success: !expired };
    }
  },

  claimGamePrize: async (
  ): Promise<{
    success: boolean;
    prize?: IPrize;
    expired?: boolean;
    campaign?: { gameType: number };
  }> => {
    set({ gameSession: { status: "loading" } });

    const state = get();
    const gameType = state.selectedGame;
    const response = await claimGamePrize(gameType!);
    if (response.error) {
      set({ gameSession: { error: response.error } });
      return { success: false };
    } else if (response.data) {
      const { success, expired, prize, selectedGame, invalid, remainingCredit } = response.data;
      if (!success) {
        if (invalid) {
          set({
            gameSession: { status: "playing" },
            selectedGame,
            initialized: false
          })
          return { success: false }
        }
        else if (expired) {
          set({ expired });
          return { success: false };
        }
        else if (remainingCredit === 0) {
          set(({
            remainingCredit,
            initialized: false
          }))
        }
      } else {
        set(({
          gameSession: { status: "playing" },
          currentPrize: prize,
          remainingCredit,
        }));
        return { success: true, prize };
      }
    }
    return { success: false };
  },
}));
