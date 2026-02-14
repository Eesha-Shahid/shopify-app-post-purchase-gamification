import React from "react";
import ScratchOverlay from "./ScratchOverlay";
import { useScratchGame } from "./ScratchGameContext";

const ScratchCard: React.FC = () => {
  const { currentPrize, gameState, scratchPercentage, setScratchPercentage } =
    useScratchGame();
    
  const handleScratchUpdate = (percentage: number): void => {
    setScratchPercentage(percentage);
  };

  return (
    <div
      className="
        relative
        w-[150px] h-[80px]
        sm:w-[150px] sm:h-[80px]
        md:w-[300px] md:h-[120px]
        lg:w-[300px] lg:h-[120px]
        mx-auto
      "
    >
      {/* Prize underneath */}
      <div className="absolute inset-0 rounded-xl flex flex-col items-center justify-center text-white shadow-lg">
        {currentPrize?.image ? (
          <img
            src={currentPrize.image}
            alt="Prize"
            className="w-20 h-20 object-contain"
          />
        ) : currentPrize?.type === 2 || currentPrize?.type === 3 ? (
          <img
            src="/game_assets/scratch/gift_box3.png"
            alt="Prize"
            className="w-40 h-40 object-contain"
          />
        ) : (
          <div className="text-9xl">
            {currentPrize?.icon}
          </div>
        )}
      </div>

      {/* Scratch overlay */}
      <ScratchOverlay onScratchUpdate={handleScratchUpdate} />

      {/* Progress indicator */}
      {gameState === "scratching" && scratchPercentage > 0 && (
        <div className="absolute -bottom-9 left-0 right-0">
          <div className="bg-gray-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-blue-500 h-full transition-all duration-300"
              style={{ width: `${Math.min(scratchPercentage, 100)}%` }}
            />
          </div>
          <p className="text-sm text-gray-100 text-center mt-1 font-medium">
            {Math.round(scratchPercentage)}% scratched
          </p>
        </div>
      )}
    </div>
  );
};

export default ScratchCard;
