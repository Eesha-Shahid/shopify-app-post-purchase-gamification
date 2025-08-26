import React, { useEffect } from "react";
import Background from "./Background";
import { useGameLogic } from "./GameLogic";
import Pipe from "./Pipe";
import Bird from "./Bird";
import { GameMenu, ScoreDisplay } from "./UI";
import { GAME_CONFIG } from "./GameConfig";
import { useAudioManager } from "./AudioManager";

const Flappy: React.FC = () => {
  const { gameState, bird, pipes, score, jump, resetGame, setGameState } =
    useGameLogic();

  const { startBackgroundMusic, stopBackgroundMusic } = useAudioManager();

  /**
   * Handle the actual game start (after leaderboard)
   */
  const handleStartGame = (): void => {
    setGameState("playing");
    startBackgroundMusic(); // Start music whenever game starts
  };

  /**
   * Stop music when game ends
   */
  useEffect(() => {
    if (gameState === "gameOver") {
      stopBackgroundMusic(); // Stop music when game is over
    }
  }, [gameState, stopBackgroundMusic]);

  /**
   * Handle keyboard controls (Spacebar)
   */
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent): void => {
      if (e.code === "Space") {
        e.preventDefault();
        if (gameState === "playing") {
          jump();
        } else {
          handleStartGame();
        }
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [jump, gameState, startBackgroundMusic]);

  return (
    <div className="flappy flex items-center justify-center min-h-screen bg-gray-900 p-4">
      <div
        className="relative border-4 border-gray-700 rounded-lg overflow-hidden cursor-pointer"
        style={{
          width: `${GAME_CONFIG.GAME_WIDTH}px`,
          height: `${GAME_CONFIG.GAME_HEIGHT}px`,
        }}
        onClick={() => {
          if (gameState === "playing") {
            jump(); // Only jump when actually playing
          } else {
            handleStartGame(); // Start game from menu or game over
          }
        }}
      >
        {/* Game background with sky image */}
        <Background />

        {/* Bird character */}
        <Bird y={bird.y} gameState={gameState} velocity={bird.velocity} />

        {/* Render all pipes */}
        {pipes.map((pipe) => (
          <Pipe key={pipe.id} x={pipe.x} topHeight={pipe.topHeight} />
        ))}

        {/* Score display */}
        <ScoreDisplay score={score} />

        {/* Menu/Game Over overlay */}
        <GameMenu gameState={gameState} onStart={jump} score={score} />
      </div>

      {/* Instructions */}
      {gameState !== "gameOver" && (
        <div className="absolute bottom-2 text-white text-center text-lg">
          <p>Click the game area or press SPACE to jump!</p>
        </div>
      )}
    </div>
  );
};

export default Flappy;
