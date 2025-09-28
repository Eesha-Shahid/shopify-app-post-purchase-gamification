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
    <div className="relative w-75 h-25 mx-auto">
      {/* Prize underneath */}
      <div className="absolute inset-0 bg-red-500 rounded-xl flex flex-col items-center justify-center text-white shadow-lg">
        {currentPrize && (
          <>
            <div className="text-4xl mb-2">{currentPrize.icon}</div>
            <div className="text-lg font-bold text-center px-4">
              {currentPrize.name}
            </div>
          </>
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
