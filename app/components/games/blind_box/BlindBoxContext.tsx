import { createContext, useContext, useReducer, useMemo } from "react";
import { PRIZE_LABELS } from "app/constants";
import { INoPrize, IPrize } from "app/definitions/types";
import {
  BlindBoxContextType,
  BlindBoxProviderProps,
  GameAction,
  GameState,
  PrizeDetail,
} from "./types";
import { capitalize } from "app/utils";

// Initial game state
const initialState: GameState = {
  totalChances: 3,
  remainingChances: 3,
  currentPrize: null,
  gamePhase: "initial",
  selectedBoxIndex: -1,
  isAnimating: false,
};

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
      return initialState;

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

export function BlindBoxProvider({
  children,
  prizes,
  playCount,
  widgetSettings,
}: BlindBoxProviderProps): JSX.Element {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // Function to generate random prize based on weighted probability
  const generateRandomPrize = (): IPrize => {
    // Exact-match prize (mode = 2)
    const match = prizes.find(
      (p) =>
        p.winningProbability.mode === 2 &&
        p.winningProbability.value === playCount,
    );
    if (match) return match;

    // Weighted probability (mode = 1)
    const weightedPrizes = prizes.filter(
      (p) => p.winningProbability.mode === 1 && p.winningProbability.value,
    );
    if (weightedPrizes.length > 0) {
      const totalWeight = weightedPrizes.reduce(
        (sum, p) => sum + (p.winningProbability.value ?? 0),
        0,
      );
      let random = Math.random() * totalWeight;

      for (const prize of weightedPrizes) {
        random -= prize.winningProbability.value ?? 0;
        if (random <= 0) return prize;
      }
    }

    // Fallback: no prize
    return {
      id: -1,
      name: "No Prize",
      type: 4,
      message: "Better luck next time!",
      winningProbability: { mode: 1, value: 0 },
      imageFile: null,
    } as INoPrize;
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

  // Build prize details once per prizes array
  const PRIZE_DETAILS = useMemo(
    () =>
      prizes.reduce<Record<number, PrizeDetail>>((acc, prize) => {
        let description: string;

        if (prize.type === 1 && (prize as any).discountCode) {
          description = `You won a ${prize.name}. Use code ${(prize as any).discountCode}.`;
        } else if (prize.type === 2) {
          description = `You won a Free ${prize.name}. Check your email for details.`;
        } else if (prize.type === 3) {
          description = `You won a free ${prize.name}! We'll contact you soon.`;
        } else if (prize.type === 4) {
          description = "Better Luck Next Time";
        } else if (prize.message && prize.message.trim() !== "") {
          description = prize.message;
        } else {
          description = `You won a ${capitalize(PRIZE_LABELS[prize.type])}!`;
        }

        acc[prize.id] = {
          name: prize.name,
          description,
        };
        return acc;
      }, {}),
    [prizes],
  );

  // Context value object
  const contextValue: BlindBoxContextType = {
    ...state,
    PRIZE_DETAILS,
    prizes,
    widgetSettings,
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
