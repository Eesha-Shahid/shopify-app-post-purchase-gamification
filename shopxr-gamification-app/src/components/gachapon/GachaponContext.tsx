import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

export interface GameContextType {
  chances: number;
  prize: string | null;
  gameState: GameState;
  setGameState: (state: GameState) => void;
  isMobile: boolean;
  spin: () => void;
  resetGame: () => void;
}

export type GameState = 'idle' | 'spinning' | 'opening' | "reward";

const GachaponContext = createContext<GameContextType | undefined>(undefined);

export const GachaponProvider = ({ children }: { children: ReactNode }) => {
  const [chances, setChances] = useState(3);
  const [prize, setPrize] = useState<string | null>(null);
  const [gameState, setGameState] = useState<GameState>("idle");
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const prizes = [
    "Smartwatch",
    "Mobile",
    "Laptop",
    "Gift Hamper",
    "Better luck next time",
  ];

  // const prizes2 = [
  //   {
  //     id: 1,
  //     name: "Smartwatch",
  //     type: 2,
  //     winningProbability: {
  //       mode: 1,
  //       value: 20
  //     }
  //   },
  //   {
  //     id: 2,
  //     name: "Mobile",
  //     type: 3,
  //     winningProbability: {
  //       mode: 1,
  //       value: 20
  //     }
  //   },
  //   {
  //     id: 3,
  //     name: "Laptop",
  //     type: 3,
  //     winningProbability: {
  //       mode: 1,
  //       value: 20
  //     }
  //   },
  //   {
  //     id: 4,
  //     name: "Gift Hamper",
  //     type: 1,
  //     discountCode: 'GIFT10%',
  //     winningProbability: {
  //       mode: 1,
  //       value: 20
  //     }
  //   },
  //   {
  //     id: 4,
  //     name: "Better luck next time",
  //     type: 4,
  //     winningProbability: {
  //       mode: 1,
  //       value: 20
  //     } 
  //   }
  // ]

  const spin = () => {
    if (chances > 0 && gameState === "idle") {
      const randomPrize = prizes[Math.floor(Math.random() * prizes.length)];
      setPrize(randomPrize);
      setGameState("spinning");
      setChances((prev) => prev - 1);
    }
  };

  const resetGame = () => {
    setChances(3);
    setPrize(null);
    setGameState("idle");
  };

  return (
    <GachaponContext.Provider
      value={{
        chances,
        prize,
        gameState,
        setGameState,
        isMobile,
        spin,
        resetGame,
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
