import React from "react";
import { useScratchGame } from "./ScratchGameContext";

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
  const isLastChance = remainingChances === 1;

  return (
    <div className="absolute top-0 left-0 right-0 bottom-0 bg-black/75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
        <div className="mb-6">
          <h2 className="!text-3xl !font-bold text-yellow-600 !mb-4">
            {isWinner ? 'Congratulations! 🎉' : 'Oh no! ☹️'}
          </h2>

          <div className="text-6xl mb-4">{currentPrize?.icon}</div>
          {isWinner && (
            <p className="!text-lg text-gray-700 !mb-4">{currentPrize?.name}</p>
          )}
          <p className="!text-xl text-gray-700 !mb-4 !font-semibold">
            {currentPrize?.message}
          </p>
        </div>

        <p className="text-gray-600 !mb-6">
          {isLastChance
            ? "This was your last chance!"
            : `You have ${remainingChances - 1} ${
                remainingChances - 1 === 1 ? "chance" : "chances"
              } remaining.`}
        </p>
        <div className="flex gap-4 justify-center">
          {!isLastChance && (
            <button
              onClick={startNewGame}
              className="bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200 cursor-pointer"
            >
              Continue
            </button>
          )}
          <button
            onClick={resetGame}
            className={`font-semibold py-2 px-6 rounded-lg transition-colors duration-200 cursor-pointer ${
              isLastChance
                ? "bg-blue-600 hover:bg-blue-700 text-white"
                : "bg-gray-600 hover:bg-gray-700 text-white"
            }`}
          >
            {isLastChance ? "Play Again" : "Quit"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ScratchPrizeReveal;
