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
      <>
          {/* Prize Icon */}
          <div className="text-9xl mb-12">{currentPrize?.icon}</div>

          {/* Prize Title */}
          <div className="relative mb-6">
            <h2 className="!text-2xl md:!text-4xl lg:!text-5xl !font-black !mb-3 !drop-shadow-2xl animate-pulse">
              <span className="bg-gradient-to-r from-yellow-300 via-yellow-100 to-yellow-300 bg-clip-text text-transparent">
                {currentPrize?.message}
              </span>
            </h2>
            
            {/* Decorative sparkles */}
            <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 flex gap-4">
              <span className="text-yellow-300 text-2xl animate-bounce">✨</span>
              <span className="text-yellow-300 text-2xl animate-bounce" style={{ animationDelay: '0.2s' }}>⭐</span>
              <span className="text-yellow-300 text-2xl animate-bounce" style={{ animationDelay: '0.4s' }}>✨</span>
            </div>
          </div>

          {/* Coupon Code */}
          {currentPrize?.type === 1 && (currentPrize as any).discountCode && (
            <div className="space-y-2">
              <p className="text-yellow-200 text-sm md:text-base font-semibold">
                Your Discount Code:
              </p>
              <div
                className="inline-flex items-center justify-center bg-gray-50/30 text-black font-bold px-8 py-3 
                          rounded-xl text-xl md:text-3xl tracking-wider shadow-lg cursor-pointer
                          hover:scale-105 transition-transform duration-200"
              >
                {(currentPrize as any).discountCode}
              </div>
              <p className="text-yellow-200 text-xs opacity-70">Click to copy</p>
            </div>
          )}

          {/* Action Button */}
          <button
            onClick={remainingChances > 0 ? continueGame : resetGame}
            onMouseEnter={handleButtonMouseEnter}
            onMouseLeave={handleButtonMouseLeave}
            className="flex items-center justify-center h-14 px-8 
                      bg-yellow-600! hover:bg-yellow-500! 
                      text-white text-lg md:text-xl font-bold 
                      rounded-xl border border-yellow-300! shadow-lg 
                      cursor-pointer transition-all duration-200 
                      min-w-[230px] text-center"
          >
            {remainingChances > 0 ? "Play Again" : "Close Game"}
          </button>
        </>
    </div>
  );
};

export default ScratchPrizeReveal;
