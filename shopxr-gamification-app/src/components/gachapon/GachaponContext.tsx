import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import type { GameContextType, GameState, PrizeInfo } from "./types";
import { useGameStore } from "@src/stores/useGameStore";
import type { IPrize } from "@src/types";
import { getFileUrl, getPrizeMessage } from "@src/utils";

const GachaponContext = createContext<GameContextType | undefined>(undefined);

export const GachaponProvider = ({ children }: { children: ReactNode }) => {
  const remainingCredit = useGameStore((s) => s.remainingCredit);

  const startGameSession = useGameStore((s) => s.startGameSession);
  const claimGamePrize = useGameStore((s) => s.claimGamePrize);

  // const [chances, setChances] = useState(3);
  const [prize, setPrize] = useState<IPrize | null>(null);
  const [gameState, setGameState] = useState<GameState>("idle");
  const [isMobile, setIsMobile] = useState(false);
  const [currentHeight, setCurrentHeight] = useState(0);
3
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
      setCurrentHeight(window.innerHeight);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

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


  const spin = async() => {
    if (remainingCredit && remainingCredit > 0 && gameState === "idle") {
      setGameState('validating')
      const result = await claimGamePrize();
      if (!result.success) {
        resetGame()
      }
      else if (result.prize) {
        setPrize(result.prize);
      }
      setGameState("spinning");
    }
  };

  const startGame = async () => {
    await startGameSession();
    resetGame();
  };

  const resetGame = () => {
    setPrize(null);
    setGameState("idle")
  }

  return (
    <GachaponContext.Provider
      value={{
        currentPrize: prize,
        getPrizeInfo,
        gameState,
        setGameState,
        isMobile,
        currentHeight,
        spin,
        startGame,
      }}
    >
      {children}
    </GachaponContext.Provider>
  );
};

export const useGacha = (): GameContextType => {
  const context = useContext(GachaponContext);
  if (!context) {
    throw new Error("useGacha must be used within GachaponProvider");
  }
  return context;
};
