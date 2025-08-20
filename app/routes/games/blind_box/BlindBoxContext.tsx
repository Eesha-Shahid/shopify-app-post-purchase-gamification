import React, { createContext, useContext, useReducer, ReactNode } from "react";

export type PrizeType = "empty" | "small" | "medium" | "large";
export type GamePhase =
  | "initial"
  | "boxSelected"
  | "prizeRevealed"
  | "gameOver";

interface PrizeWeights {
  empty: number;
  small: number;
  medium: number;
  large: number;
}

interface PrizeDetail {
  name: string;
  description: string;
}

interface PrizeDetails {
  empty: PrizeDetail;
  small: PrizeDetail;
  medium: PrizeDetail;
  large: PrizeDetail;
}

export interface GameState {
  totalChances: number;
  remainingChances: number;
  currentPrize: PrizeType | null;
  gamePhase: GamePhase;
  selectedBoxIndex: number;
  isAnimating: boolean;
}

export type GameAction =
  | { type: "SELECT_BOX"; payload: number }
  | { type: "REVEAL_PRIZE"; payload: PrizeType }
  | { type: "PLAY_AGAIN" }
  | { type: "RESET_GAME" }
  | { type: "SET_ANIMATING"; payload: boolean }
  | { type: "GAME_OVER" };

export interface BlindBoxContextType extends GameState {
  PRIZE_DETAILS: PrizeDetails;
  selectBox: (boxIndex: number) => void;
  playAgain: () => void;
  resetGame: () => void;
  setAnimating: (isAnimating: boolean) => void;
}

// Prize types with their weights (higher weight = higher chance)
const PRIZE_WEIGHTS: PrizeWeights = {
  empty: 40, // 40% chance
  small: 30, // 30% chance
  medium: 20, // 20% chance
  large: 10, // 10% chance
};

const PRIZE_DETAILS: PrizeDetails = {
  empty: { name: "Empty", description: "Better luck next time!" },
  small: { name: "Small Prize", description: "You won a small reward!" },
  medium: {
    name: "Medium Prize",
    description: "Nice! You got a medium prize!",
  },
  large: {
    name: "Large Prize",
    description: "Jackpot! You won the grand prize!",
  },
};

// Initial game state
const initialState: GameState = {
  totalChances: 3,
  remainingChances: 3,
  currentPrize: null,
  gamePhase: "initial",
  selectedBoxIndex: -1,
  isAnimating: false,
};

// Action types
const ACTIONS = {
  SELECT_BOX: "SELECT_BOX",
  REVEAL_PRIZE: "REVEAL_PRIZE",
  PLAY_AGAIN: "PLAY_AGAIN",
  RESET_GAME: "RESET_GAME",
  SET_ANIMATING: "SET_ANIMATING",
  GAME_OVER: "GAME_OVER",
} as const;

// Reducer function to manage state changes
function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "SELECT_BOX":
      return {
        ...state,
        selectedBoxIndex: action.payload,
        gamePhase: "boxSelected",
        isAnimating: true,
      };

    case "REVEAL_PRIZE":
      return {
        ...state,
        currentPrize: action.payload,
        gamePhase: "prizeRevealed",
        remainingChances: state.remainingChances - 1,
        isAnimating: false,
      };

    case "PLAY_AGAIN":
      return {
        ...state,
        gamePhase: "initial",
        selectedBoxIndex: -1,
        currentPrize: null,
        isAnimating: false,
      };

    case "RESET_GAME":
      return {
        ...initialState,
      };

    case "SET_ANIMATING":
      return {
        ...state,
        isAnimating: action.payload,
      };

    case "GAME_OVER":
      return {
        ...state,
        gamePhase: "gameOver",
      };

    default:
      return state;
  }
}

// Create context
const BlindBoxContext = createContext<BlindBoxContextType | undefined>(
  undefined,
);

interface BlindBoxProviderProps {
  children: ReactNode;
}

// Context provider component
export function BlindBoxProvider({
  children,
}: BlindBoxProviderProps): JSX.Element {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // Function to generate random prize based on weighted probability
  const generateRandomPrize = (): PrizeType => {
    const prizes = Object.keys(PRIZE_WEIGHTS) as PrizeType[];
    const weights = Object.values(PRIZE_WEIGHTS);

    // Calculate total weight
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

    // Generate random number between 0 and totalWeight
    let random = Math.random() * totalWeight;

    // Find which prize the random number falls into
    for (let i = 0; i < prizes.length; i++) {
      random -= weights[i];
      if (random <= 0) {
        return prizes[i];
      }
    }

    // Fallback to empty (shouldn't reach here)
    return "empty";
  };

  // Game action functions
  const selectBox = (boxIndex: number): void => {
    if (state.isAnimating || state.gamePhase !== "initial") return;

    dispatch({ type: "SELECT_BOX", payload: boxIndex });

    // Generate prize after a delay to sync with animation
    setTimeout(() => {
      const prize = generateRandomPrize();
      dispatch({ type: "REVEAL_PRIZE", payload: prize });
    }, 2000); // 2 second delay for box animation
  };

  const playAgain = (): void => {
    if (state.remainingChances > 0) {
      dispatch({ type: "PLAY_AGAIN" });
    } else {
      dispatch({ type: "GAME_OVER" });
    }
  };

  const resetGame = (): void => {
    dispatch({ type: "RESET_GAME" });
  };

  const setAnimating = (isAnimating: boolean): void => {
    dispatch({ type: "SET_ANIMATING", payload: isAnimating });
  };

  // Context value object
  const contextValue: BlindBoxContextType = {
    ...state,
    PRIZE_DETAILS,
    selectBox,
    playAgain,
    resetGame,
    setAnimating,
  };

  return (
    <BlindBoxContext.Provider value={contextValue}>
      {children}
    </BlindBoxContext.Provider>
  );
}

// Custom hook to use the context
export function useBlindBox(): BlindBoxContextType {
  const context = useContext(BlindBoxContext);
  if (!context) {
    throw new Error("useBlindBox must be used within a BlindBoxProvider");
  }
  return context;
}
