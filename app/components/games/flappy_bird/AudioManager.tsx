import { useCallback, useEffect, useRef } from "react";
import { AUDIO_PATHS } from "./GameConfig";

export interface AudioManager {
  startBackgroundMusic: () => void;
  stopBackgroundMusic: () => void;
  playGameOverSound: () => void;
  playJumpSound: () => void;
}

/**
 * Custom hook for managing game audio
 * Handles background music, sound effects, and audio state
 */
export const useAudioManager = (): AudioManager => {
  const backgroundMusicRef = useRef<HTMLAudioElement | null>(null);
  const gameOverSoundRef = useRef<HTMLAudioElement | null>(null);
  const jumpSoundRef = useRef<HTMLAudioElement | null>(null);

  /**
   * Initialize audio objects
   */
  useEffect(() => {
    // Create audio objects with error handling
    try {
      backgroundMusicRef.current = new Audio(AUDIO_PATHS.BACKGROUND_MUSIC);
      gameOverSoundRef.current = new Audio(AUDIO_PATHS.GAME_OVER_SOUND);
      jumpSoundRef.current = new Audio(AUDIO_PATHS.JUMP_SOUND);

      // Add error event listeners
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.addEventListener("error", (e: Event) => {
          console.log("Background music failed to load:", e);
        });
      }

      if (gameOverSoundRef.current) {
        gameOverSoundRef.current.addEventListener("error", (e: Event) => {
          console.log("Game over sound failed to load:", e);
        });
      }

      if (jumpSoundRef.current) {
        jumpSoundRef.current.addEventListener("error", (e: Event) => {
          console.log("Jump sound failed to load:", e);
        });
      }

      // Configure background music
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.loop = true;
        backgroundMusicRef.current.volume = 0.3; // Lower volume for background
        // Preload the audio
        backgroundMusicRef.current.preload = "auto";
      }

      // Configure sound effects
      if (gameOverSoundRef.current) {
        gameOverSoundRef.current.volume = 0.5;
        gameOverSoundRef.current.preload = "auto";
      }
      if (jumpSoundRef.current) {
        jumpSoundRef.current.volume = 0.4;
        jumpSoundRef.current.preload = "auto";
      }
    } catch (error) {
      console.log("Error initializing audio:", error);
    }
    // Cleanup on unmount
    return () => {
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.pause();
        backgroundMusicRef.current = null;
      }
      if (gameOverSoundRef.current) {
        gameOverSoundRef.current = null;
      }
      if (jumpSoundRef.current) {
        jumpSoundRef.current = null;
      }
    };
  }, []);

  /**
   * Start background music
   */
  const startBackgroundMusic = useCallback(() => {
    if (backgroundMusicRef.current) {
      backgroundMusicRef.current.currentTime = 0; // Reset to beginning
      backgroundMusicRef.current.play().catch((error: unknown) => {
        console.log("Background music play failed:", error);
        // Note: Many browsers require user interaction before playing audio
      });
    }
  }, []);

  /**
   * Stop background music
   */
  const stopBackgroundMusic = useCallback(() => {
    if (backgroundMusicRef.current) {
      backgroundMusicRef.current.pause();
      backgroundMusicRef.current.currentTime = 0;
    }
  }, []);

  /**
   * Play game over sound
   */
  const playGameOverSound = useCallback(() => {
    if (gameOverSoundRef.current) {
      try {
        gameOverSoundRef.current.currentTime = 0;
        // Force play without readiness check - let browser handle it
        const playPromise = gameOverSoundRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch((error: unknown) => {
            // console.log("Game over sound play failed:", error);
            // console.log(
            //   "Make sure the file exists at:",
            //   AUDIO_PATHS.GAME_OVER_SOUND
            // );
          });
        }
      } catch (error) {
        console.log("Error playing game over sound:", error);
      }
    }
  }, []);

  /**
   * Play jump sound
   */
  const playJumpSound = useCallback(() => {
    if (jumpSoundRef.current) {
      jumpSoundRef.current.currentTime = 0;
      jumpSoundRef.current.play().catch((error: unknown) => {
        console.log("Jump sound play failed:", error);
      });
    }
  }, []);

  return {
    startBackgroundMusic,
    stopBackgroundMusic,
    playGameOverSound,
    playJumpSound,
  };
};
