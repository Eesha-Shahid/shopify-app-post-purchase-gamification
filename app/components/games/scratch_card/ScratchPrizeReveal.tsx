import React from "react";
import { useScratchGame } from "./ScratchGameContext";
import { Frown, Gift, RotateCcw, Trophy } from "lucide-react";

const ScratchPrizeReveal: React.FC = () => {
  const {
    currentPrize,
    isScratchedEnough,
    gameState,
    remainingChances,
    startNewGame,
    resetGame,
  } = useScratchGame();

  if (!isScratchedEnough || gameState !== "revealed") return null;

  const isWinner = currentPrize?.name !== "Better Luck Next Time";

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
        <div className="mb-6">
          {isWinner ? (
            <Trophy className="w-16 h-16 text-green-500 mx-auto mb-4" />
          ) : (
            <Frown className="w-16 h-16 text-gray-500 mx-auto mb-4" />
          )}

          <div className="text-6xl mb-4">{currentPrize?.icon}</div>

          <h2 className={`!text-2xl !font-bold !mb-2 ${currentPrize?.color}`}>
            {isWinner ? "Congratulations!" : "Oh no!"}
          </h2>

          <p className="!text-lg text-gray-700 !mb-4">{currentPrize?.name}</p>

          {isWinner && (
            <p className="!text-sm text-green-600 !font-medium">
              You won a prize! 🎉
            </p>
          )}
        </div>

        <div className="space-y-3">
          {remainingChances > 0 ? (
            <button
              onClick={startNewGame}
              className="w-full bg-green-500 hover:bg-green-600 text-white py-3 px-6 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Gift className="w-5 h-5" />
              Try Again ({remainingChances} left)
            </button>
          ) : (
            <div className="text-center">
              <p className="text-gray-600 !mb-4">No more chances left!</p>
              <button
                onClick={resetGame}
                className="w-full bg-green-500 hover:bg-green-600 text-white py-3 px-6 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                Start Over
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ScratchPrizeReveal;
