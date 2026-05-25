import { motion } from "motion/react";
import { useSpin } from "./SpinContext";
import { PrizeReveal, StartGameModal, Wheel } from "./SpinItems";
import { getGameHeader } from "app/utils/game";
import { GameState } from "./types";

export default function MainSpin() {
  // game state and actions.
  const {
    prizes,
    credits,
    rotation,
    gameState,
    currentPrize,
    handleSpin,
    handlePlayGame,
  } = useSpin();

  const isSpinning = gameState === GameState.Spinning;
  const isRevealed = gameState === GameState.PrizeRevealed;

  return (
    <div className="relative h-dvh w-full flex flex-col bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 overflow-hidden">
      {gameState === GameState.Idle && <StartGameModal onClick={handlePlayGame} />}

      <div className="flex-1 flex flex-col items-center justify-start gap-4 sm:gap-6 md:gap-8 px-3 pt-3 pb-16 sm:px-5 sm:pt-5 sm:pb-20 md:px-8 md:pt-8 md:pb-24">
        <div className="w-full max-w-4xl text-center">
          <motion.h1
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, type: "spring" }}
            className="text-3xl lg:text-4xl font-extrabold text-white mb-2 drop-shadow-lg"
          >
            Spin the Wheel
          </motion.h1>

          <motion.p
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-lg text-white/90 font-medium"
          >
            {getGameHeader(credits ?? 0)}
          </motion.p>
        </div>

        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.4, type: "spring" }}
          className="
            flex-1
            w-full
            flex items-center justify-center
            px-2 sm:px-3 md:px-4
          "
        >
          {isRevealed ? (
            <PrizeReveal
              prize={currentPrize}
              onPlayAgain={handlePlayGame}
              showPlayAgain={credits > 0}
            />
          ) : (
            <Wheel
              prizes={prizes}
              rotation={rotation}
              isSpinning={isSpinning}
            />
          )}
        </motion.div>

        {!isRevealed && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className=""
          >
            <motion.button
              whileTap={!isSpinning && credits > 0 ? { scale: 0.95 } : {}}
              onClick={handleSpin}
              disabled={isSpinning || credits <= 0}
              className={`
              px-8 py-3 rounded-full text-lg md:text-xl font-bold
              shadow-2xl transform transition-all  hover:scale-105
              ${
                isSpinning || credits <= 0
                  ? "bg-gray-400 cursor-not-allowed text-gray-200"
                  : "bg-gradient-to-r from-yellow-400 to-orange-500 text-white hover:shadow-3xl cursor-pointer"
              }
            `}
            >
              {isSpinning
                ? "Spinning..."
                : credits <= 0
                  ? "No Credits"
                  : "Spin Now"}
            </motion.button>
          </motion.div>
        )}
      </div>

      <footer className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30">
        <div className="flex items-center justify-center gap-2 rounded-full backdrop-blur-[1px]">
          <p className="text-white/80 text-xs sm:text-sm font-medium">
            Powered by
          </p>
          <img
            src="/assets/logos/logo-white.png"
            alt="ShopXR"
            className="h-4 sm:h-5 w-auto object-contain"
          />
        </div>
      </footer>
    </div>
  );
}
