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
      <div
        className="
          flex flex-col gap-6
          rounded-xl
          py-6 px-6
          shadow-lg
          text-center
        "
        style={{
          background:
            "linear-gradient(#232323, #232323) padding-box, linear-gradient(180deg, #FF0BFF 0%, #6859FF 47.12%, #6EFFFF 100%) border-box",
          border: "2px solid transparent",
        }}
      >
          {/* Prize Display */}
          <div className="flex justify-center items-center">
            {currentPrize?.image ? (
              <img
                src={currentPrize.image}
                alt="Prize"
                className="w-24 h-24 object-contain"
              />
            ) : currentPrize?.type === 2 || currentPrize?.type === 3 ? (
              <img
                src="/game_assets/scratch/gift_box3.png"
                alt="Prize"
                className="w-24 h-24 object-contain"
              />
            ) : (
              <div className="text-6xl sm:text-8xl md:text-9xl">
                {currentPrize?.icon}
              </div>
            )}
          </div>

          {/* Congratulations Text */}
          {currentPrize?.type !== 4 && (
            <span
              className="
                text-xl sm:text-xl md:text-3xl
                font-bold
                bg-gradient-to-r from-[#FF0BFF] via-[#8725FF] to-[#69FFFF]
                bg-clip-text text-transparent
              "
            >
              Congratulations
            </span>
          )}

          {/* Prize Name */}
          <span className="text-xl text-white sm:text-2xl md:text-4xl font-bold">
            {currentPrize?.name}
          </span>

          {/* Prize Message */}
          {currentPrize?.message && (
            <span
              className="
                text-lg sm:text-xl md:text-2xl
                font-bold
                bg-gradient-to-r from-[#FF0BFF] via-[#8725FF] to-[#69FFFF]
                bg-clip-text text-transparent
              "
            >
              {currentPrize?.message}
            </span>
          )}

          {/* Coupon Code */}
          {currentPrize?.type === 1 && (currentPrize as any).discountCode && (
            <div className="space-y-2">
              <p className="text-yellow-200 text-xs sm:text-sm md:text-base font-semibold">
                Your Discount Code:
              </p>
              <div
                className="
                  inline-flex items-center justify-center
                  bg-gray-50/30 text-black font-bold
                  px-4 sm:px-6 md:px-8
                  py-2 sm:py-3
                  rounded-xl
                  text-base sm:text-xl md:text-3xl
                  tracking-wider
                  shadow-lg
                  cursor-pointer
                  hover:scale-105 transition-transform duration-200
                "
              >
                {(currentPrize as any).discountCode}
              </div>
              <p className="text-yellow-200 text-xs sm:text-sm opacity-70">
                Click to copy
              </p>
            </div>
          )}

        <div className="flex gap-4 justify-center">
          {!isLastChance && <button
            onClick={startNewGame}
            style={{
              backgroundImage:
                "linear-gradient(111.55deg, #FF0BFF 8.04%, #6853FF 50.47%, #6EFFFF 88.27%)",
            }}
            className={`
              w-full sm:w-auto
              text-white
              py-2 px-8
              rounded-4xl
              font-semibold
              transition-transform
              hover:scale-105
              active:scale-95
              disabled:bg-gray-600 disabled:cursor-not-allowed
              cursor-pointer
              shadow-md
              ${isLastChance
                ? "bg-blue-600 hover:bg-blue-700 text-white"
                : "bg-gray-600 hover:bg-gray-700 text-white"}
            `}
          >
            Continue
          </button>
          }
          <button
            onClick={resetGame}
            style={{
              backgroundImage:
                "linear-gradient(111.55deg, #FF0BFF 8.04%, #6853FF 50.47%, #6EFFFF 88.27%)",
            }}
            className="
              w-full sm:w-auto
              text-white
              py-2 px-8
              rounded-4xl
              font-semibold
              transition-transform
              hover:scale-105
              active:scale-95
              disabled:bg-gray-600 disabled:cursor-not-allowed
              cursor-pointer
              shadow-md
            "
          >
            {isLastChance ? "Try Again" : "Close Game"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ScratchPrizeReveal;
