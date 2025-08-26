import { useCallback, useEffect, useRef } from "react";

interface AudioPaths {
  BACKGROUND_MUSIC: string;
  GAME_OVER: string;
  HIT: string;
}

export interface AudioManager {
  startBackgroundMusic: () => void;
  stopBackgroundMusic: () => void;
  playGameOverSound: () => void;
  playHitSound: () => void;
}

const AUDIO_PATHS: AudioPaths = {
  BACKGROUND_MUSIC: "/game_assets/whack_a_mole/background_music2.mp3",
  GAME_OVER: "/game_assets/whack_a_mole/game_over2.wav",
  HIT: "/game_assets/whack_a_mole/hit.wav",
};

export const useAudioManager = (): AudioManager => {
  const backgroundMusicRef = useRef<HTMLAudioElement | null>(null);
  const gameOverSoundRef = useRef<HTMLAudioElement | null>(null);
  const hitSoundRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    try {
      backgroundMusicRef.current = new Audio(AUDIO_PATHS.BACKGROUND_MUSIC);
      gameOverSoundRef.current = new Audio(AUDIO_PATHS.GAME_OVER);
      hitSoundRef.current = new Audio(AUDIO_PATHS.HIT);

      // Configure background music
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.loop = true;
        backgroundMusicRef.current.volume = 0.3;
        backgroundMusicRef.current.preload = "auto";
      }

      // Configure sound effects
      if (gameOverSoundRef.current) {
        gameOverSoundRef.current.volume = 0.5;
        gameOverSoundRef.current.preload = "auto";
      }
      if (hitSoundRef.current) {
        hitSoundRef.current.volume = 0.4;
        hitSoundRef.current.preload = "auto";
      }
    } catch (error) {
      console.log("Error initializing audio:", error);
    }

    return () => {
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.pause();
        backgroundMusicRef.current = null;
      }
      if (gameOverSoundRef.current) {
        gameOverSoundRef.current = null;
      }
      if (hitSoundRef.current) {
        hitSoundRef.current = null;
      }
    };
  }, []);

  const startBackgroundMusic = useCallback(() => {
    if (backgroundMusicRef.current) {
      backgroundMusicRef.current.currentTime = 0;
      backgroundMusicRef.current.play().catch((error: unknown) => {
        console.log("Background music play failed:", error);
      });
    }
  }, []);

  const stopBackgroundMusic = useCallback(() => {
    if (backgroundMusicRef.current) {
      backgroundMusicRef.current.pause();
      backgroundMusicRef.current.currentTime = 0;
    }
  }, []);

  const playGameOverSound = useCallback(() => {
    if (gameOverSoundRef.current) {
      gameOverSoundRef.current.currentTime = 0;
      gameOverSoundRef.current.play().catch((error: unknown) => {
        console.log("Game over sound play failed:", error);
      });
    }
  }, []);

  const playHitSound = useCallback(() => {
    if (hitSoundRef.current) {
      hitSoundRef.current.currentTime = 0;
      hitSoundRef.current.play().catch((error: unknown) => {
        console.log("Hit sound play failed:", error);
      });
    }
  }, []);

  return {
    startBackgroundMusic,
    stopBackgroundMusic,
    playGameOverSound,
    playHitSound,
  };
};
