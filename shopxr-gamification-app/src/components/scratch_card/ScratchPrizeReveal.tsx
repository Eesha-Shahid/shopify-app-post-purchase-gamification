import React from "react";
import { useScratchGame } from "./ScratchGameContext";

const ScratchPrizeReveal: React.FC = () => {
  const {
    currentPrize,
    isScratchedEnough,
    gameState,
    remainingChances,
    continueGame,
    resetGame,
  } = useScratchGame();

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

  if (!isScratchedEnough || gameState !== "revealed") return null;

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-6 px-4">
      <div
        className="
          flex flex-col gap-6
          rounded-xl
          py-6 px-6 sm:py-8 sm:px-12 md:py-10 md:px-24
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
              className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 object-contain"
            />
          ) : currentPrize?.type === 2 || currentPrize?.type === 3 ? (
            <img
              src="/game_assets/scratch/gift_box3.png"
              alt="Prize"
              className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 object-contain"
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
              text-xl sm:text-2xl md:text-4xl
              font-bold
              bg-gradient-to-r from-[#FF0BFF] via-[#8725FF] to-[#69FFFF]
              bg-clip-text text-transparent
            "
          >
            Congratulations
          </span>
        )}

        {/* Prize Name */}
        <span className="text-xl sm:text-2xl md:text-4xl font-bold">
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

        {/* Action Button */}
        <button
          onClick={remainingChances > 0 ? continueGame : resetGame}
          onMouseEnter={handleButtonMouseEnter}
          onMouseLeave={handleButtonMouseLeave}
          style={{
            backgroundImage:
              "linear-gradient(111.55deg, #FF0BFF 8.04%, #6853FF 50.47%, #6EFFFF 88.27%)",
          }}
          className="
            w-full sm:w-auto
            text-white
            py-2 sm:py-3 px-8 sm:px-16 md:px-20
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
          {remainingChances > 0 ? "Try Again" : "Close Game"}
        </button>
      </div>
    </div>
  );
};

export default ScratchPrizeReveal;
