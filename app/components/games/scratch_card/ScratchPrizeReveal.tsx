import React from "react";
import { useScratchGame } from "./ScratchGameContext";

//* Handle mouse enter for button animations
const handleButtonMouseEnter = (
  e: React.MouseEvent<HTMLButtonElement>,
): void => {
  gsap.to(e.currentTarget, {
    scale: 1.05,
    duration: 0.2,
    ease: "power2.out",
  });
};

//* Handle mouse leave for button animations
const handleButtonMouseLeave = (
  e: React.MouseEvent<HTMLButtonElement>,
): void => {
  gsap.to(e.currentTarget, {
    scale: 1,
    duration: 0.2,
    ease: "power2.out",
  });
};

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

  return (
    <div className="absolute top-0 left-0 right-0 bottom-0 flex items-center justify-center z-50 p-4">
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
          {currentPrize?.iconImage ? (
            <img
              src={currentPrize.iconImage}
              alt="Prize icon"
              className="w-20 h-20 md:w-32 md:h-32 object-contain"
            />
          ) : (
            <div className="sm:text-3xl md:text-8xl">
              {currentPrize?.icon}
            </div>
          )}
        </div>

        {/* Prize Message */}
        {currentPrize?.message && (
          <span
            className="
              text-lg md:text-xl
              font-bold
              bg-gradient-to-r from-[#FF0BFF] via-[#8725FF] to-[#69FFFF]
              bg-clip-text text-transparent
            "
          >
            {currentPrize?.message}
          </span>
        )}

        <div className="flex gap-4 justify-center">
          {remainingChances >= 1 && (
            <button
              onClick={startNewGame}
              onMouseEnter={handleButtonMouseEnter}
              onMouseLeave={handleButtonMouseLeave}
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
              bg-blue-600 hover:bg-blue-700 text-white
            `}
            >
              Play Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ScratchPrizeReveal;
