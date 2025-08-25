import React from "react";
import { useGameLogic, CharacterType } from "./WhackGameLogic";
import { FaHeart } from "react-icons/fa";

const WhackAMole: React.FC = () => {
  const {
    score,
    lives,
    gameOver,
    holes,
    handleWhack,
    resetGame,
    gameStarted,
    setGameStarted,
    isPlaying,
  } = useGameLogic();

  const handleHoleClick = (index: number, hole: CharacterType): void => {
    handleWhack(index, hole);
  };

  const handleStartGameClick = (): void => {
    setGameStarted(true);
    resetGame();
  };

  return (
    <div className="whack-font min-h-screen bg-gray-900 flex items-center justify-center">
      {/* Game Container - Full screen on mobile, contained on desktop */}
      <div
        className="relative w-full h-screen md:h-auto md:w-[800px] md:aspect-[4/3] bg-cover bg-center md:rounded-lg md:overflow-hidden md:border-4 md:border-gray-700"
        style={{
          backgroundImage: 'url("/game_assets/whack_a_mole/ground.jpg")',
        }}
      >
        {/* Game Board */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className={`grid grid-cols-3 w-full max-w-[90%] md:max-w-[500px] gap-4 md:gap-6 p-4 md:p-8 ${
              gameStarted ? "cursor-pointer" : ""
            }`}
          >
            {holes.map((hole, index) => (
              <div
                key={index}
                className="relative aspect-square flex items-center justify-center"
                onClick={() => handleHoleClick(index, hole)}
              >
                <img
                  src="/game_assets/whack_a_mole/hole.png"
                  alt="Pipe"
                  className="absolute w-full h-full object-contain"
                />
                {hole && (
                  <img
                    src={`/game_assets/whack_a_mole/${hole}.png`}
                    alt={hole}
                    className="absolute w-[80%] h-[80%] bottom-[15%] transition-all duration-200 transform hover:scale-105"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Score Display */}
        <div className="absolute top-4 left-4 bg-white/90 px-3 py-2 rounded-lg shadow-lg">
          <p className="!text-xl md:!text-2xl font-bold whitespace-nowrap">
            Score: {score}
          </p>
        </div>

        {/* Lives Display */}
        <div className="absolute top-4 right-4 bg-white/90 px-3 py-2 rounded-lg shadow-lg flex items-center">
          <span className="!text-xl md:!text-2xl font-bold mr-2 whitespace-nowrap">
            Lives:
          </span>
          {[...Array(lives)].map((_, i) => (
            <FaHeart
              key={i}
              className="text-red-500 text-xl md:text-2xl mx-0.5"
            />
          ))}
        </div>

        {/* Start Game Modal */}
        {!gameStarted && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl p-6 w-[90%] max-w-md">
              <h1 className="!text-3xl md:!text-4xl font-bold !mb-6 text-orange-800 text-center">
                Whack-A-Mole
              </h1>
              <div className="mb-6">
                <p className="!text-xl !mb-3 text-center text-gray-800 font-medium">
                  🎮 How to Play:
                </p>
                <ul className="!text-base md:!text-lg space-y-1 text-gray-700 list-disc pl-6">
                  <li>Click on the moles to whack them (+5 points)</li>
                  <li>Avoid hitting the enemy plants</li>
                  <li>You have 3 lives to start with</li>
                  <li>Lose a life if you hit an enemy plant</li>
                  <li>Lose a life if you miss whacking a mole</li>
                  <li>Game over when all lives are lost!</li>
                </ul>
              </div>
              <button
                onClick={handleStartGameClick}
                className="w-full bg-orange-600 hover:bg-orange-700 text-white font-medium py-3 px-6 rounded-full text-lg transition-colors tracking-wider cursor-pointer"
              >
                Start Game
              </button>
            </div>
          </div>
        )}

        {/* Game Over Modal */}
        {gameOver && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl p-6 w-[90%] max-w-md text-center">
              <h2 className="!text-3xl md:!text-4xl font-bold !mb-4 text-gray-800">
                Game Over!
              </h2>
              <p className="!text-2xl md:!text-3xl !mb-6 text-green-800 font-bold">
                Final Score: {score}
              </p>
              <button
                onClick={resetGame}
                className="w-full bg-orange-600 hover:bg-orange-700 text-white font-medium py-3 px-6 rounded-full text-lg transition-colors tracking-wider"
              >
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WhackAMole;
