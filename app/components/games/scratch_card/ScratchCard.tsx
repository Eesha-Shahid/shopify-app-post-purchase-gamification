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
        md:w-[200px] md:h-[120px]
        mx-auto
      "
    >
      {/* Prize underneath */}
      <div className="flex items-center justify-center">
        {currentPrize?.iconImage ? (
          <img
            src={currentPrize.iconImage}
            alt={currentPrize.name}
            className="w-16 h-16 md:w-20 md:h-20 object-contain mt-4"
          />
        ) : (
          <div className="text-7xl">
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
