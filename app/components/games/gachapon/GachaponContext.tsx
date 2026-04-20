import { createContext, useContext, useState, useEffect, useMemo } from "react";
import { GachaponProviderProps, GameContextType, GameState, PrizeDetail } from "./types";
import { INoPrize, IPrize } from "app/definitions/types";
import { getPrizeMessage } from "app/utils/game";

const GachaponContext = createContext<GameContextType | undefined>(undefined);

export const GachaponProvider : React.FC<GachaponProviderProps> = ({
  children,
  prizes,
  playCount,
  widgetSettings,
}: GachaponProviderProps) => {
  const [chances, setChances] = useState(3);
  const [prize, setPrize] = useState<IPrize | null>(null);
  const [gameState, setGameState] = useState<GameState>("idle");
  const [initialized, setInitialized] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024 || window.innerWidth >= 1440);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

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

  // Build prize details once per prizes array
  const PRIZE_DETAILS = useMemo(
    () =>
      prizes.reduce<Record<number, PrizeDetail>>((acc, prize) => {
        const description = getPrizeMessage(prize);
        acc[prize.id] = {
          name: prize.name,
          description,
        };
        return acc;
      }, {}),
    [prizes],
  );

  const spin = () => {
    if (chances > 0 && gameState === "idle") {
      const randomPrize = generateRandomPrize();
      setPrize(randomPrize);
      setGameState("spinning");
      setChances((prev) => prev - 1);
    }
  };

  const startGame = () => {
    setInitialized(true);
  }

  const resetGame = () => {
    setChances(3);
    setPrize(null);
    setGameState("idle");
  };

  return (
    <GachaponContext.Provider
      value={{
        chances,
        initialized,
        currentPrize: prize,
        prizes,
        widgetSettings,
        gameState,
        setGameState,
        isMobile,
        spin,
        startGame,
        resetGame,
        PRIZE_DETAILS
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
