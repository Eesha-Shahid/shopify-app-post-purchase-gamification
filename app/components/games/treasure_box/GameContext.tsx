import React, { createContext, useContext, useReducer, ReactNode } from "react";
import { GameAction, GameContextType, GameProviderProps, GameState } from "./types";

export const GameContext = createContext<GameContextType | undefined>(
  undefined,
);

const initialState: GameState = {
  chances: 3,
  gamePhase: "initial",
  selectedBox: null,
  boxResults: [null, null, null],
  initialized: false,
};

//* Game state reducer - handles all state changes
const gameReducer = (state: GameState, action: GameAction): GameState => {
  switch (action.type) {
    case "INITIALIZE": 
      return {
        ...state,
        initialized: true,
      }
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
    case "RESTART_GAME":
      return {
        ...initialState
      };
    case "CLOSE_MODAL":
      return {
        ...state
      };
    default:
      return state;
  }
};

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
