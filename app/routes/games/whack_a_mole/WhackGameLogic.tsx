import { useState, useEffect, useCallback } from "react";
import { useAudioManager } from "./AudioManager";

interface GameConfig {
  TOTAL_HOLES: number;
  MOLE_APPEAR_TIME: number;
  ENEMY_APPEAR_TIME: number;
  MOLE_SCORE: number;
  INITIAL_LIVES: number;
}

export type CharacterType = "mole" | "enemy" | null;

export interface GameLogicReturn {
  score: number;
  lives: number;
  gameOver: boolean;
  holes: CharacterType[];
  handleWhack: (index: number, type: CharacterType) => void;
  resetGame: () => void;
  gameStarted: boolean;
  setGameStarted: (started: boolean) => void;
  isPlaying: boolean;
}

const GAME_CONFIG: GameConfig = {
  TOTAL_HOLES: 9,
  MOLE_APPEAR_TIME: 800,
  ENEMY_APPEAR_TIME: 1200,
  MOLE_SCORE: 5,
  INITIAL_LIVES: 3,
};

export const useGameLogic = (): GameLogicReturn => {
  const [score, setScore] = useState<number>(0);
  const [lives, setLives] = useState<number>(GAME_CONFIG.INITIAL_LIVES);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [holes, setHoles] = useState<CharacterType[]>(
    Array(GAME_CONFIG.TOTAL_HOLES).fill(null),
  );
  const [gameStarted, setGameStarted] = useState<boolean>(false);

  const {
    startBackgroundMusic,
    stopBackgroundMusic,
    playGameOverSound,
    playHitSound,
  } = useAudioManager();

  const resetGame = useCallback(() => {
    setScore(0);
    setLives(GAME_CONFIG.INITIAL_LIVES);
    setGameOver(false);
    setHoles(Array(GAME_CONFIG.TOTAL_HOLES).fill(null));
    setIsPlaying(true);
    setGameStarted(true);
    startBackgroundMusic();
  }, [startBackgroundMusic]);

  const handleWhack = useCallback(
    (index: number, type: CharacterType): void => {
      if (!isPlaying || holes[index] === null) return;

      if (type === "mole") {
        setScore((prev) => prev + GAME_CONFIG.MOLE_SCORE);
        setHoles((prev) => {
          const newHoles = [...prev];
          newHoles[index] = null;
          return newHoles;
        });
        playHitSound();
      } else if (type === "enemy") {
        setLives((prev) => {
          const newLives = prev - 1;
          if (newLives === 0) {
            setGameOver(true);
            setIsPlaying(false);
            stopBackgroundMusic();
            playGameOverSound();
          }
          return newLives;
        });
        setHoles((prev) => {
          const newHoles = [...prev];
          newHoles[index] = null;
          return newHoles;
        });
      }
    },
    [isPlaying, holes, playHitSound, stopBackgroundMusic, playGameOverSound],
  );

  useEffect(() => {
    if (!isPlaying || gameOver) return;

    const spawnCharacter = (): NodeJS.Timeout | void => {
      if (!isPlaying || gameOver) return;

      const emptyHoles = holes.reduce<number[]>((acc, hole, index) => {
        if (hole === null) acc.push(index);
        return acc;
      }, []);

      if (emptyHoles.length === 0) return;

      const randomHoleIndex =
        emptyHoles[Math.floor(Math.random() * emptyHoles.length)];
      const isMole = Math.random() > 0.3; // 70% chance for mole, 30% for enemy

      setHoles((prev) => {
        const newHoles = [...prev];
        newHoles[randomHoleIndex] = isMole ? "mole" : "enemy";
        return newHoles;
      });

      const timeout = setTimeout(
        () => {
          setHoles((prev) => {
            const newHoles = [...prev];
            if (newHoles[randomHoleIndex] === "mole") {
              // Reduce life if mole disappears without being whacked
              setLives((prev) => {
                const newLives = prev - 1;
                if (newLives === 0) {
                  setGameOver(true);
                  setIsPlaying(false);
                  stopBackgroundMusic();
                  playGameOverSound();
                }
                return newLives;
              });
            }
            newHoles[randomHoleIndex] = null;
            return newHoles;
          });
        },
        isMole ? GAME_CONFIG.MOLE_APPEAR_TIME : GAME_CONFIG.ENEMY_APPEAR_TIME,
      );

      return timeout;
    };

    const gameInterval = setInterval(spawnCharacter, 1000);
    return () => clearInterval(gameInterval);
  }, [isPlaying, gameOver, holes, stopBackgroundMusic, playGameOverSound]);

  useEffect(() => {
    return () => {
      stopBackgroundMusic();
    };
  }, [stopBackgroundMusic]);

  return {
    score,
    lives,
    gameOver,
    holes,
    handleWhack,
    resetGame,
    gameStarted,
    setGameStarted,
    isPlaying,
  };
};
