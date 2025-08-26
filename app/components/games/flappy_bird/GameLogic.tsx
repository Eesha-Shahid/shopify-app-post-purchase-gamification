import { useState, useEffect, useCallback, useRef } from "react";
import { GAME_CONFIG } from "./GameConfig";
import { useAudioManager } from "./AudioManager";
import { GameState } from "./Bird";

export interface Bird {
  y: number;
  velocity: number;
}

export interface Pipe {
  x: number;
  topHeight: number;
  passed: boolean;
  id: number;
}

export interface GameLogicReturn {
  gameState: GameState;
  bird: Bird;
  pipes: Pipe[];
  score: number;
  jump: () => void;
  resetGame: () => void;
  setGameState: (state: GameState) => void;
}

/**
 * Custom hook for game physics and state management
 * Handles all game logic including physics, collision detection, and scoring
 */
export const useGameLogic = (): GameLogicReturn => {
  const [gameState, setGameState] = useState<GameState>("menu");
  const [bird, setBird] = useState<Bird>({
    y: GAME_CONFIG.GAME_HEIGHT / 2,
    velocity: 0,
  });
  const [pipes, setPipes] = useState<Pipe[]>([]);
  const [score, setScore] = useState<number>(0);
  const frameCount = useRef<number>(0);

  // Audio management
  const {
    startBackgroundMusic,
    stopBackgroundMusic,
    playGameOverSound,
    playJumpSound,
  } = useAudioManager();

  /**
   * Reset game to initial state
   */
  const resetGame = useCallback(() => {
    setBird({
      y: GAME_CONFIG.GAME_HEIGHT / 2,
      velocity: 0,
    });
    setPipes([]);
    setScore(0);
    frameCount.current = 0;
  }, []);

  /**
   * Handle bird jump mechanics and game state transitions
   */
  const jump = useCallback(() => {
    if (gameState === "menu") {
      setGameState("playing");
      startBackgroundMusic(); // start music when gameplay begins
    }
    if (gameState === "playing") {
      setBird((prev) => ({
        ...prev,
        velocity: GAME_CONFIG.JUMP_FORCE,
      }));
      playJumpSound(); // Play jump sound effect
    }
    if (gameState === "gameOver") {
      resetGame();
      setGameState("menu");
    }
  }, [gameState, resetGame, startBackgroundMusic, playJumpSound]);

  /**
   * Collision detection between bird and pipes/boundaries
   * @param birdY - Current bird Y position
   * @param currentPipes - Array of current pipe objects
   * @returns True if collision detected
   */
  const checkCollision = useCallback(
    (birdY: number, currentPipes: Pipe[]): boolean => {
      const birdLeft = 100;
      const birdRight = birdLeft + GAME_CONFIG.BIRD_SIZE;
      const birdTop = birdY;
      const birdBottom = birdY + GAME_CONFIG.BIRD_SIZE;

      // Check ground and ceiling collision
      if (birdTop <= 0 || birdBottom >= GAME_CONFIG.GAME_HEIGHT) {
        return true;
      }

      // Check pipe collision
      for (let pipe of currentPipes) {
        const pipeLeft = pipe.x;
        const pipeRight = pipe.x + GAME_CONFIG.PIPE_WIDTH;

        // Check if bird is horizontally aligned with pipe
        if (birdRight > pipeLeft && birdLeft < pipeRight) {
          // Check if bird hits top or bottom pipe
          if (
            birdTop < pipe.topHeight ||
            birdBottom > pipe.topHeight + GAME_CONFIG.PIPE_GAP
          ) {
            return true;
          }
        }
      }
      return false;
    },
    [],
  );

  /**
   * Main game loop - handles physics, spawning, and collision detection
   * Runs at ~60 FPS when game is in 'playing' state
   */
  useEffect(() => {
    if (gameState !== "playing") return;

    const gameLoop = setInterval(() => {
      frameCount.current++;

      // Update bird physics
      setBird((prev) => {
        const newVelocity = prev.velocity + GAME_CONFIG.GRAVITY;
        const newY = prev.y + newVelocity;

        return {
          y: Math.max(
            0,
            Math.min(newY, GAME_CONFIG.GAME_HEIGHT - GAME_CONFIG.BIRD_SIZE),
          ),
          velocity: newVelocity,
        };
      });

      // Update pipes and handle spawning
      setPipes((prev) => {
        let newPipes = [...prev];

        // Spawn new pipe at regular intervals
        if (frameCount.current % GAME_CONFIG.PIPE_SPAWN_RATE === 0) {
          const topHeight =
            Math.random() *
              (GAME_CONFIG.GAME_HEIGHT - GAME_CONFIG.PIPE_GAP - 100) +
            50;
          newPipes.push({
            x: GAME_CONFIG.GAME_WIDTH,
            topHeight,
            passed: false,
            id: Date.now(), // Unique identifier for each pipe
          });
        }

        // Move pipes and remove off-screen ones
        newPipes = newPipes
          .map((pipe) => ({ ...pipe, x: pipe.x - GAME_CONFIG.PIPE_SPEED }))
          .filter((pipe) => pipe.x > -GAME_CONFIG.PIPE_WIDTH);

        return newPipes;
      });

      // Check for score updates and collisions
      setBird((currentBird) => {
        setPipes((currentPipes) => {
          // Update score when bird passes pipes
          const newPipes = currentPipes.map((pipe) => {
            if (!pipe.passed && pipe.x + GAME_CONFIG.PIPE_WIDTH < 100) {
              setScore((prev) => prev + 1);
              return { ...pipe, passed: true };
            }
            return pipe;
          });

          // Check for collisions
          if (checkCollision(currentBird.y, currentPipes)) {
            setGameState("gameOver");
            stopBackgroundMusic(); // Stop music on game over
            playGameOverSound(); // Play game over sound
          }

          return newPipes;
        });
        return currentBird;
      });
    }, 16); // ~60 FPS

    return () => clearInterval(gameLoop);
  }, [gameState, checkCollision, stopBackgroundMusic, playGameOverSound]);

  return {
    gameState,
    bird,
    pipes,
    score,
    jump,
    resetGame,
    setGameState,
  };
};
