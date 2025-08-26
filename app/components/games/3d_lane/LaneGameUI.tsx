import React, { useEffect, useState } from "react";
import { Heart, Trophy, RotateCcw } from "lucide-react";
import { useGame } from "./LaneGameContext";

const LaneGameUI: React.FC = () => {
  const { state, actions } = useGame();
  const [isMobile, setIsMobile] = useState<boolean>(false);

  // Detect if device is mobile
  useEffect(() => {
    const checkMobile = (): void => {
      const isMobileDevice =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent,
        ) ||
        "ontouchstart" in window ||
        window.innerWidth <= 768;
      setIsMobile(isMobileDevice);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handlePlayAgain = (e: React.MouseEvent | React.TouchEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    actions.restartGame();
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-10">
      {/* Lives display - Top left corner */}
      <div className="absolute top-4 left-4 flex items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-1 bg-black/50 backdrop-blur-sm rounded-lg px-3 py-2">
          <Heart className="w-5 h-5 text-red-500" />
          <span className="text-white font-bold text-lg">{state.lives}</span>
        </div>
      </div>

      {/* Score display - Top right corner */}
      <div className="absolute top-4 right-4 flex items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-1 bg-black/50 backdrop-blur-sm rounded-lg px-3 py-2">
          <Trophy className="w-5 h-5 text-yellow-500" />
          <span className="text-white font-bold text-lg">{state.score}</span>
        </div>
      </div>

      {/* Controls hint - Bottom center */}
      {state.gameRunning && (
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 pointer-events-none max-w-xs w-full px-4">
          <div
            className="bg-black/50 backdrop-blur-sm rounded-lg px-4 py-2 mx-auto"
            style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            {isMobile ? (
              <p className="text-white text-xs text-center leading-relaxed">
                <span className="font-bold">Swipe Left/Right</span> to move
                <br />
                <span className="font-bold">Swipe Up</span> or{" "}
                <span className="font-bold">Tap</span> to jump
              </p>
            ) : (
              <p className="text-white text-sm text-center">
                Use <span className="font-bold">A/D</span> or{" "}
                <span className="font-bold">←/→</span> to move,{" "}
                <span className="font-bold">W</span> or{" "}
                <span className="font-bold">↑</span> or{" "}
                <span className="font-bold">Space</span> to jump
              </p>
            )}
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {state.gameOver && (
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center pointer-events-auto">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 text-center">
            {/* Game Over Title */}
            <h1 className="!text-4xl !font-bold text-gray-800 !mb-4">
              Game Over!
            </h1>

            {/* Scores */}
            <div className="space-y-3 mb-6">
              <div className="flex items-center justify-between bg-gray-100 rounded-lg px-4 py-3">
                <span className="text-gray-600 font-medium">Final Score:</span>
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-yellow-500" />
                  <span className="text-xl font-bold text-gray-800">
                    {state.score || 0}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between bg-gradient-to-r from-yellow-100 to-yellow-200 rounded-lg px-4 py-3">
                <span className="text-gray-700 font-medium">High Score:</span>
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-yellow-600" />
                  <span className="text-xl font-bold text-gray-800">
                    {state.highScore || 0}
                  </span>
                </div>
              </div>
            </div>

            {/* New High Score Celebration */}
            {state.score === state.highScore && state.score > 0 && (
              <div className="mb-6 p-3 bg-gradient-to-r from-green-100 to-green-200 rounded-lg">
                <p className="text-green-800 font-bold text-lg">
                  🎉 New High Score! 🎉
                </p>
              </div>
            )}

            {/* Play Again Button */}
            <button
              onClick={handlePlayAgain}
              onTouchEnd={handlePlayAgain}
              className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-bold py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-105 flex items-center justify-center gap-2 active:scale-95"
              style={{
                touchAction: "manipulation",
                WebkitTapHighlightColor: "rgba(0,0,0,0.1)",
                cursor: "pointer",
              }}
            >
              <RotateCcw className="w-5 h-5" />
              Play Again
            </button>

            {/* Tips */}
            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <p className="text-gray-600 text-sm">
                <span className="font-medium">Pro Tip:</span> Jump over
                obstacles and collect gems to increase your score!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Loading/Start Screen */}
      {!state.gameRunning && !state.gameOver && (
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900 to-purple-900 flex items-center justify-center pointer-events-auto">
          <div className="text-center text-white">
            <h1 className="!text-6xl !font-bold !mb-4 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
              3D Runner
            </h1>
            <p className="!text-xl !mb-8 opacity-80">
              Get ready to run and collect gems!
            </p>
            {isMobile && (
              <div className="!mb-6 p-4 bg-white/10 rounded-lg backdrop-blur-sm">
                <p className="!text-lg mb-2">Touch Controls:</p>
                <p className="!text-sm opacity-90">
                  Swipe ← → to move lanes
                  <br />
                  Swipe ↑ or tap to jump
                </p>
              </div>
            )}
            <div className="animate-pulse">
              <p className="!text-lg">Starting game...</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LaneGameUI;
