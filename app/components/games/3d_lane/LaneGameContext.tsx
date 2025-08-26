import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useMemo,
  ReactNode,
} from "react";

export interface Obstacle {
  id: number;
  lane: number;
  z: number;
  active: boolean;
}

export interface Gem {
  id: number;
  lane: number;
  z: number;
  active: boolean;
}

export interface GameState {
  // Player state
  playerLane: number; // 0 = left, 1 = middle, 2 = right
  playerY: number; // For jumping vertical
  playerZ: number; // For jumping forward
  playerVelocityY: number; // Vertical velocity for jumping
  lives: number;
  score: number;
  highScore: number;

  // Game state
  gameRunning: boolean;
  gameOver: boolean;
  gameSpeed: number;

  // Objects in the game
  obstacles: Obstacle[];
  gems: Gem[];

  // Camera and movement
  cameraZ: number;
  worldZ: number;
}

export interface GameActions {
  startGame: () => void;
  endGame: () => void;
  restartGame: () => void;
  movePlayer: (direction: number) => void;
  jumpPlayer: () => void;
  landPlayer: () => void;
  loseLife: () => void;
  collectGem: () => void;
  updateWorld: () => void;
  addObstacle: (obstacle: Obstacle) => void;
  addGem: (gem: Gem) => void;
  removeObstacle: (id: number) => void;
  removeGem: (id: number) => void;
}

export interface GameContextType {
  state: GameState;
  actions: GameActions;
}

const getInitialState = (): GameState => {
  // Get highscore from local storage, if local storage not available use 0
  let savedHighScore = 0;
  try {
    const saved = localStorage.getItem("runnerGameHighScore");
    savedHighScore = saved ? parseInt(saved, 10) : 0;
  } catch (e) {
    savedHighScore = 0;
  }

  return {
    // Player state
    playerLane: 1, // 0 = left, 1 = middle, 2 = right
    playerY: 0, // For jumping vertical
    playerZ: 0, // For jumping forward
    playerVelocityY: 0, // Vertical velocity for jumping
    lives: 3,
    score: 0,
    highScore: savedHighScore,

    // Game state
    gameRunning: false,
    gameOver: false,
    gameSpeed: 0.25,

    // Objects in the game
    obstacles: [],
    gems: [],

    // Camera and movement
    cameraZ: 10,
    worldZ: 0,
  };
};

//* Initial Game State
const initialState = getInitialState();

//* Game Action Types
const ACTIONS = {
  START_GAME: "START_GAME",
  END_GAME: "END_GAME",
  RESTART_GAME: "RESTART_GAME",
  MOVE_PLAYER: "MOVE_PLAYER",
  JUMP_PLAYER: "JUMP_PLAYER",
  LAND_PLAYER: "LAND_PLAYER",
  LOSE_LIFE: "LOSE_LIFE",
  COLLECT_GEM: "COLLECT_GEM",
  UPDATE_WORLD: "UPDATE_WORLD",
  ADD_OBSTACLE: "ADD_OBSTACLE",
  ADD_GEM: "ADD_GEM",
  REMOVE_OBSTACLE: "REMOVE_OBSTACLE",
  REMOVE_GEM: "REMOVE_GEM",
} as const;

export type GameActionType =
  | { type: "START_GAME" }
  | { type: "END_GAME" }
  | { type: "RESTART_GAME" }
  | { type: "MOVE_PLAYER"; direction: number }
  | { type: "JUMP_PLAYER" }
  | { type: "LAND_PLAYER" }
  | { type: "LOSE_LIFE" }
  | { type: "COLLECT_GEM" }
  | { type: "UPDATE_WORLD" }
  | { type: "ADD_OBSTACLE"; obstacle: Obstacle }
  | { type: "ADD_GEM"; gem: Gem }
  | { type: "REMOVE_OBSTACLE"; id: number }
  | { type: "REMOVE_GEM"; id: number };

//* Game reducer to handle state changes
function gameReducer(state: GameState, action: GameActionType): GameState {
  switch (action.type) {
    case ACTIONS.START_GAME:
      return {
        ...getInitialState(),
        gameRunning: true,
        gameOver: false,
        highScore: state.highScore, // Preserve high score when starting new game
      };

    case ACTIONS.END_GAME:
      const newHighScore = Math.max(state.highScore, state.score);
      // Save high score to localStorage
      try {
        localStorage.setItem("runnerGameHighScore", newHighScore.toString());
      } catch (e) {
        // If localStorage is not available, just continue
      }
      return {
        ...state,
        gameRunning: false,
        gameOver: true,
        highScore: newHighScore,
      };

    case ACTIONS.RESTART_GAME:
      return {
        ...getInitialState(),
        gameRunning: true,
        gameOver: false,
        highScore: state.highScore,
      };

    case ACTIONS.MOVE_PLAYER:
      // Ensure player stays within lanes (0, 1, 2)
      const newLane = Math.max(
        0,
        Math.min(2, state.playerLane + action.direction),
      );
      return {
        ...state,
        playerLane: newLane,
      };

    case ACTIONS.JUMP_PLAYER:
      // Only jump if player is on the ground
      if (state.playerY <= 0) {
        return {
          ...state,
          playerVelocityY: 0.3, // Initial upward velocity
          playerZ: state.playerZ - 1, // Set jump forward
        };
      }
      return state;

    case ACTIONS.LAND_PLAYER:
      const gravity = -0.015; // Gravity acceleration
      const newVelocityY = state.playerVelocityY + gravity; // Apply gravity
      const newY = Math.max(0, state.playerY + newVelocityY); // Update position
      const newZ = newY <= 0 ? 0 : state.playerZ; // Reset Z when landing
      return {
        ...state,
        playerY: newY,
        playerVelocityY: newY <= 0 ? 0 : newVelocityY, // Reset velocity when landing
        playerZ: newZ,
      };

    case ACTIONS.LOSE_LIFE:
      const newLives = state.lives - 1;
      return {
        ...state,
        lives: newLives,
        gameRunning: newLives > 0,
        gameOver: newLives <= 0,
      };

    case ACTIONS.COLLECT_GEM:
      return {
        ...state,
        score: state.score + 1,
      };

    case ACTIONS.UPDATE_WORLD:
      return {
        ...state,
        worldZ: state.worldZ + state.gameSpeed,
        gameSpeed: state.gameSpeed, // Constant speed
      };

    case ACTIONS.ADD_OBSTACLE:
      return {
        ...state,
        obstacles: [...state.obstacles, action.obstacle],
      };

    case ACTIONS.ADD_GEM:
      return {
        ...state,
        gems: [...state.gems, action.gem],
      };

    case ACTIONS.REMOVE_OBSTACLE:
      return {
        ...state,
        obstacles: state.obstacles.filter(
          (obstacle) => obstacle.id !== action.id,
        ),
      };

    case ACTIONS.REMOVE_GEM:
      return {
        ...state,
        gems: state.gems.filter((gem) => gem.id !== action.id),
      };

    default:
      return state;
  }
}

//* Create context
const GameContext = createContext<GameContextType | undefined>(undefined);

interface LaneGameProviderProps {
  children: ReactNode;
}

//* Context provider component
export function LaneGameProvider({
  children,
}: LaneGameProviderProps): JSX.Element {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // Action creators for cleaner code
  const actions = useMemo(
    (): GameActions => ({
      startGame: () => dispatch({ type: ACTIONS.START_GAME }),
      endGame: () => dispatch({ type: ACTIONS.END_GAME }),
      restartGame: () => dispatch({ type: ACTIONS.RESTART_GAME }),
      movePlayer: (direction: number) =>
        dispatch({ type: ACTIONS.MOVE_PLAYER, direction }),
      jumpPlayer: () => dispatch({ type: ACTIONS.JUMP_PLAYER }),
      landPlayer: () => dispatch({ type: ACTIONS.LAND_PLAYER }),
      loseLife: () => dispatch({ type: ACTIONS.LOSE_LIFE }),
      collectGem: () => dispatch({ type: ACTIONS.COLLECT_GEM }),
      updateWorld: () => dispatch({ type: ACTIONS.UPDATE_WORLD }),
      addObstacle: (obstacle: Obstacle) =>
        dispatch({ type: ACTIONS.ADD_OBSTACLE, obstacle }),
      addGem: (gem: Gem) => dispatch({ type: ACTIONS.ADD_GEM, gem }),
      removeObstacle: (id: number) =>
        dispatch({ type: ACTIONS.REMOVE_OBSTACLE, id }),
      removeGem: (id: number) => dispatch({ type: ACTIONS.REMOVE_GEM, id }),
    }),
    [],
  );

  return (
    <GameContext.Provider value={{ state, actions }}>
      {children}
    </GameContext.Provider>
  );
}

//* Custom hook to use game context
export function useGame(): GameContextType {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error("useGame must be used within a GameProvider");
  }
  return context;
}
