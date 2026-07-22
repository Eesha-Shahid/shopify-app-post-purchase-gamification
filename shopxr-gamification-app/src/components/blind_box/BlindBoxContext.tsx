import { createContext, useContext, useReducer, useState, useEffect } from "react";
import type {
  BlindBoxContextType,
  BlindBoxProviderProps,
  GameAction,
  GameState,
  PrizeInfo,
} from "./types";
import { useGameStore } from "@src/stores/useGameStore";
import { getFileUrl, getPrizeMessage } from "@src/utils";
import type { IPrize } from "@src/types";

// Initial game state
const initialState: GameState = {
  gameStart: false,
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
        gamePhase: "prizeRevealed",
        isAnimating: false,
      };

    case "START_GAME":
      return {
        ...initialState,
        gameStart: true,
      };

    case "RESET_GAME": 
      return {
        ...initialState,
        gameStart: false
      }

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
}: BlindBoxProviderProps): JSX.Element {
  const prizes = useGameStore((s) => s.prizes);

  const startGameSession = useGameStore((s) => s.startGameSession);
  const claimGamePrize = useGameStore((s) => s.claimGamePrize);

  const [state, dispatch] = useReducer(gameReducer, initialState);

  const [dimensions, setDimensions] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });

  useEffect(() => {
      const handleResize = () => {
        setDimensions({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      }
      handleResize();
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }, []);

  // Game action functions
  const selectBox = async(boxIndex: number): Promise<void> => {
    if (state.isAnimating || state.gamePhase !== "initial") return;

    const result = await claimGamePrize();
    if (!result.success) {
      dispatch({ type: "RESET_GAME" })    
    }
    else if (result.prize) {
      dispatch({ type: "SELECT_BOX", payload: boxIndex });
  
      // Reveal prize after a delay to sync with animation
      setTimeout(async () => {
        dispatch({ type: "REVEAL_PRIZE", payload: result.prize! });
      }, 2000); // 1 second delay for box animation
    }
  };

  const handleStartGame = async () => {
    await startGameSession();
    dispatch({ type: "START_GAME" });
  };

  const setAnimating = (isAnimating: boolean): void => {
    dispatch({ type: "SET_ANIMATING", payload: isAnimating });
  };

  //* Get prize display information
  const getPrizeInfo = (prize: IPrize): PrizeInfo => {
    const imageUrl =
      getFileUrl(prize.imageFile) ??
      "/game_assets/blind_box/mystery_box.png"

    const text = getPrizeMessage(prize);

    return {
      prize,
      text,
      imageUrl,
    };
  };

  // Context value object
  const contextValue: BlindBoxContextType = {
    ...state,
    prizes,
    selectBox,
    handleStartGame,
    dimensions,
    setAnimating,
    getPrizeInfo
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
