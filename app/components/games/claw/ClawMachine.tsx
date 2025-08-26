import React from "react";
import { useClawGame } from "./ClawContext";
import Claw from "./Claw";
import PrizeBall from "./PrizeBall";
import { ArrowLeft, ArrowRight, Play, RotateCcw } from "lucide-react";
import { Rarity } from "./prizeLogic";

const ClawMachine: React.FC = () => {
  const {
    gameStage,
    remainingAttempts,
    wonPrizes,
    moveClaw,
    grabPrize,
    resetGame,
    fixedBallPositions,
    grabbedBall,
  } = useClawGame();

  const getRarityTextColor = (rarity: Rarity): string => {
    switch (rarity) {
      case "legendary":
        return "text-purple-600";
      case "rare":
        return "text-yellow-600";
      case "uncommon":
        return "text-blue-600";
      default:
        return "text-gray-500";
    }
  };

  const handleMoveLeft = (): void => {
    moveClaw("left");
  };

  const handleMoveRight = (): void => {
    moveClaw("right");
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-gradient-to-b from-red-500 to-red-700 rounded-2xl p-6 shadow-2xl">
      {/* Header */}
      <div className="text-center mb-4">
        <h1 className="!text-3xl !font-bold text-white !mb-2">
          🎪 Claw Machine 🎪
        </h1>
        <div className="flex justify-center gap-4 text-white">
          <span className="bg-black/30 px-3 py-1 rounded">
            Attempts: {remainingAttempts}
          </span>
          <span className="bg-black/30 px-3 py-1 rounded">
            Prizes: {wonPrizes.length}
          </span>
        </div>
      </div>

      {/* Game Area */}
      <div className="relative bg-gradient-to-b from-cyan-200 to-cyan-400 rounded-xl h-80 border-4 border-gray-700 overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-20">
          <div className="grid grid-cols-8 grid-rows-6 h-full">
            {Array.from({ length: 48 }).map((_, i) => (
              <div key={i} className="border border-gray-300"></div>
            ))}
          </div>
        </div>

        {/* Claw */}
        <Claw />

        {/* Prize Balls - Using fixed positions, hide grabbed ball */}
        {fixedBallPositions.map((ball, index) => (
          <PrizeBall
            key={ball.id}
            position={ball}
            index={index}
            isGrabbed={grabbedBall !== null && grabbedBall.id === ball.id}
          />
        ))}

        {/* Game Over Overlay */}
        {gameStage === "gameOver" && (
          <div
            className="fixed inset-0 bg-black/80 flex items-center justify-center"
            style={{ zIndex: 99999 }}
          >
            <div
              className="bg-white rounded-2xl p-8 max-w-md w-full mx-4 text-center relative"
              style={{ zIndex: 100000 }}
            >
              <h2 className="!text-3xl !font-bold !mb-6 text-gray-800">
                🎉 Game Over! 🎉
              </h2>

              <div className="1mb-6">
                <div className="!text-6xl !mb-4">🏆</div>
                <p className="!text-xl !font-semibold text-gray-700 !mb-2">
                  You won{" "}
                  <span className="text-green-600 !font-bold">
                    {wonPrizes.length}
                  </span>{" "}
                  prize{wonPrizes.length !== 1 ? "s" : ""}!
                </p>
                <p className="text-gray-600">Thanks for playing!</p>
              </div>

              {/* Show won prizes */}
              {wonPrizes.length > 0 && (
                <div className="!mb-6 p-4 bg-gray-50 rounded-lg">
                  <h3 className="!text-lg !font-semibold !mb-3 text-gray-800">
                    Your Collection:
                  </h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    {wonPrizes.map((prize, index) => (
                      <div
                        key={index}
                        className="bg-white rounded-lg p-3 shadow-sm border text-center min-w-[80px]"
                      >
                        <div className="!text-2xl !mb-1">{prize.icon}</div>
                        <div className="text-xs font-medium text-gray-700">
                          {prize.name}
                        </div>
                        <div
                          className={`text-xs ${getRarityTextColor(prize.rarity)}`}
                        >
                          {prize.rarity}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={resetGame}
                className="bg-green-500 hover:bg-green-600 text-white px-8 py-3 rounded-xl font-bold text-lg transition-colors flex items-center gap-2 mx-auto shadow-lg"
              >
                <RotateCcw size={20} />
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-6 space-y-4">
        {/* Movement Controls - Only Left and Right */}
        <div className="flex justify-center">
          <div className="flex gap-4">
            <button
              onClick={handleMoveLeft}
              disabled={gameStage !== "playing"}
              className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white p-3 rounded-lg transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <button
              onClick={handleMoveRight}
              disabled={gameStage !== "playing"}
              className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white p-3 rounded-lg transition-colors"
            >
              <ArrowRight size={20} />
            </button>
          </div>
        </div>

        {/* Grab Button */}
        <div className="flex justify-center">
          <button
            onClick={grabPrize}
            disabled={gameStage !== "playing" || remainingAttempts <= 0}
            className="bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white px-8 py-4 rounded-xl font-bold text-lg transition-colors flex items-center gap-2"
          >
            <Play size={24} />
            {gameStage === "grabbing" ? "Grabbing..." : "GRAB PRIZE!"}
          </button>
        </div>
      </div>

      {/* Won Prizes Display */}
      {wonPrizes.length > 0 && (
        <div className="mt-6 bg-white/20 rounded-lg p-4">
          <h3 className="text-white !font-semibold mb-2 text-center">
            Your Prizes:
          </h3>
          <div className="flex flex-wrap justify-center gap-2">
            {wonPrizes.map((prize, index) => (
              <div
                key={index}
                className="bg-white/30 rounded-lg p-2 text-center"
              >
                <div className="!text-2xl !mb-1">{prize.icon}</div>
                <div className="text-xs text-white">{prize.name}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ClawMachine;
