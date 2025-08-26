export interface GameConfig {
  BIRD_SIZE: number;
  PIPE_WIDTH: number;
  PIPE_GAP: number;
  GRAVITY: number;
  JUMP_FORCE: number;
  PIPE_SPEED: number;
  GAME_WIDTH: number;
  GAME_HEIGHT: number;
  PIPE_SPAWN_RATE: number;
}

export interface ImagePaths {
  SKY: string;
  BIRD: string;
  PIPE_UP: string;
  PIPE_DOWN: string;
}

export interface AudioPaths {
  BACKGROUND_MUSIC: string;
  GAME_OVER_SOUND: string;
  JUMP_SOUND: string;
}

export const GAME_CONFIG: GameConfig = {
  BIRD_SIZE: 40,
  PIPE_WIDTH: 60,
  PIPE_GAP: 150,
  GRAVITY: 0.25, // Gentle falling speed
  JUMP_FORCE: -6, // Gentle jump force
  PIPE_SPEED: 3,
  GAME_WIDTH: 800,
  GAME_HEIGHT: 600,
  PIPE_SPAWN_RATE: 90, // frames between pipe spawns
};

// Image paths configuration
export const IMAGE_PATHS: ImagePaths = {
  SKY: "/game_assets/flappy_bird/sky.jpg",
  BIRD: "/game_assets/flappy_bird/bird.png",
  PIPE_UP: "/game_assets/flappy_bird/pipe_up.png",
  PIPE_DOWN: "/game_assets/flappy_bird/pipe_down.png",
};

// Audio paths configuration
export const AUDIO_PATHS: AudioPaths = {
  BACKGROUND_MUSIC: "/game_assets/flappy_bird/background_music.wav",
  GAME_OVER_SOUND: "/game_assets/flappy_bird/game_over2.wav",
  JUMP_SOUND: "/game_assets/flappy_bird/jump.wav",
};
