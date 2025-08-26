import React, { createContext, useContext, useReducer, ReactNode } from "react";
import { PrizeType } from "./TreasureBoxLogic";

export type GamePhase = "initial" | "boxSelected" | "gameOver";

export interface GameState {
  chances: number;
  gamePhase: GamePhase;
  selectedBox: number | null;
  boxResults: (PrizeType | null)[];
  showModal: boolean;
}

export type GameAction =
  | {
      type: "SELECT_BOX";
      boxIndex: number;
      result: PrizeType;
    }
  | {
      type: "PLAY_AGAIN";
    }
  | {
      type: "CLOSE_GAME";
    }
  | {
      type: "RESTART_GAME";
    }
  | {
      type: "CLOSE_MODAL";
    };

export interface GameContextType {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
}

export const GameContext = createContext<GameContextType | undefined>(
  undefined,
);

const initialState: GameState = {
  chances: 3,
  gamePhase: "initial",
  selectedBox: null,
  boxResults: [null, null, null],
  showModal: false,
};

//* Game state reducer - handles all state changes
const gameReducer = (state: GameState, action: GameAction): GameState => {
  switch (action.type) {
    case "SELECT_BOX":
      return {
        ...state,
        gamePhase: "boxSelected",
        selectedBox: action.boxIndex,
        boxResults: state.boxResults.map((result, index) =>
          index === action.boxIndex ? action.result : result,
        ),
      };
    case "PLAY_AGAIN":
      return {
        ...state,
        chances: state.chances - 1,
        gamePhase: "initial",
        selectedBox: null,
        boxResults: [null, null, null],
      };
    case "CLOSE_GAME":
      return {
        ...state,
        showModal: true,
      };
    case "RESTART_GAME":
      return {
        ...initialState,
        showModal: false,
      };
    case "CLOSE_MODAL":
      return {
        ...state,
        showModal: false,
      };
    default:
      return state;
  }
};

interface GameProviderProps {
  children: ReactNode;
}

//* Context Provider Component
export const GameProvider: React.FC<GameProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      {children}
    </GameContext.Provider>
  );
};

//* Custom hook to use game context
export const useGameContext = (): GameContextType => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error("useGameContext must be used within GameProvider");
  }
  return context;
};
