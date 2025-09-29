import React, { useState } from "react";
import FlappyLeaderBoard from "./FlappyLeaderBoard";
import FlappyPrize from "./FlappyPrize";
import { GameState } from "./Bird";

interface ScoreDisplayProps {
  score: number;
}

export const ScoreDisplay: React.FC<ScoreDisplayProps> = ({ score }) => {
  return (
    <div className="absolute top-8 left-1/2 transform -translate-x-1/2 text-4xl font-bold text-white drop-shadow-lg">
      {score}
    </div>
  );
};

interface GameMenuProps {
  gameState: GameState;
  onStart: () => void;
  score: number;
}

export const GameMenu: React.FC<GameMenuProps> = ({
  gameState,
  onStart,
  score,
}) => {
  const [showPrizeModal, setShowPrizeModal] = useState<boolean>(false);

  if (gameState === "playing") return null;

  return (
    <>
      <div className="absolute inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center p-2 md:p-4">
        <div
          className="bg-gradient-to-b from-blue-400 to-blue-600 rounded-xl shadow-2xl border-4 border-yellow-300 w-full h-full max-h-full overflow-hidden
                        md:w-auto md:h-[550px] md:max-w-4xl md:min-w-[750px] md:max-h-[600px]
                        flex flex-col relative"
        >
          {/* Prize Icon - Top Right */}
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation(); // Prevent event bubbling to parent elements
              setShowPrizeModal(true);
            }}
            className="absolute top-3 right-3 md:top-4 md:right-4 text-gray-800 p-2 md:p-3 rounded-full shadow-lg transform hover:scale-110 transition-all duration-200 z-10 cursor-pointer"
          >
            <span className="text-xl md:text-2xl">
              <img
                src="/game_assets/flappy_bird/giftbox.png"
                className="size-8"
                alt="Giftbox"
              />
            </span>
          </button>

          {/* Content Area */}
          <div className="flex-1 overflow-hidden flex flex-col p-4 md:p-6 pb-16 md:pb-20">
            {/* Header */}
            <div className="text-center mb-4 md:mb-6 flex-shrink-0">
              <h1 className="!text-3xl md:!text-5xl font-medium text-white mb-2 md:mb-3">
                {gameState === "menu" ? "Flappy Bird" : "Game Over"}
              </h1>

              {gameState === "gameOver" && (
                <p className="!text-2xl md:!text-3xl text-green-300 mb-4">
                  Score: {score}
                </p>
              )}
            </div>

            {/* Leaderboard Section - Show on both menu and gameOver */}
            {(gameState === "menu" || gameState === "gameOver") && (
              <div className="flex-1 min-h-0 mb-4">
                {/* Leaderboard Component Container */}
                <div className="h-full relative">
                  <FlappyLeaderBoard
                    onContinue={onStart}
                    onClose={() => {}}
                    embedded={true}
                    isGameOver={gameState === "gameOver"}
                  />
                </div>
              </div>
            )}

            {/* Game Over Instructions - Removed since leaderboard handles the button */}
          </div>

          {/* Floating Restart Button - Removed since leaderboard handles the button now */}
        </div>
      </div>

      {/* Prize Modal */}
      {showPrizeModal && (
        <FlappyPrize onClose={() => setShowPrizeModal(false)} />
      )}
    </>
  );
};
