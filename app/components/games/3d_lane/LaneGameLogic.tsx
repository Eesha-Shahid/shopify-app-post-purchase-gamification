import React, { useEffect, useCallback, useRef } from "react";
import { useGame, Obstacle, Gem } from "./LaneGameContext";

interface TouchStart {
  x: number;
  y: number;
  time: number;
}

const LaneGameLogic: React.FC = () => {
  const { state, actions } = useGame();
  const gameLoopRef = useRef<NodeJS.Timeout | null>(null);
  const spawnTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nextObstacleId = useRef<number>(0);
  const nextGemId = useRef<number>(0);

  // Touch handling ref
  const touchStartRef = useRef<TouchStart>({ x: 0, y: 0, time: 0 });
  const touchSensitivity = 30; // Minimum distance for swipe detection
  const isTouchingRef = useRef<boolean>(false);

  // Handle touch start
  const handleTouchStart = useCallback(
    (event: Event): void => {
      const touchEvent = event as TouchEvent;
      // Don't handle game controls if game is over (modal is open)
      if (!state.gameRunning || state.gameOver) return;

      const touch = touchEvent.touches[0];
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };
      isTouchingRef.current = true;

      // Prevent default behavior
      event.preventDefault();
      event.stopPropagation();
    },
    [state.gameRunning, state.gameOver],
  );

  // Handle touch move (prevent scrolling)
  const handleTouchMove = useCallback(
    (event: Event): void => {
      // Don't handle game controls if game is over (modal is open)
      if (!state.gameRunning || state.gameOver) return;
      event.preventDefault();
      event.stopPropagation();
    },
    [state.gameRunning, state.gameOver],
  );

  // Handle touch end (swipe detection)
  const handleTouchEnd = useCallback(
    (event: Event): void => {
      const touchEvent = event as TouchEvent;
      // Don't handle game controls if game is over (modal is open)
      if (!state.gameRunning || state.gameOver || !isTouchingRef.current)
        return;

      isTouchingRef.current = false;
      const touch = touchEvent.changedTouches[0];
      const deltaX = touch.clientX - touchStartRef.current.x;
      const deltaY = touch.clientY - touchStartRef.current.y;
      const deltaTime = Date.now() - touchStartRef.current.time;

      // Prevent default behavior
      event.preventDefault();
      event.stopPropagation();

      // Quick tap (less than 200ms) or significant swipe
      const isQuickTap =
        deltaTime < 200 && Math.abs(deltaX) < 20 && Math.abs(deltaY) < 20;
      const isSwipe =
        Math.abs(deltaX) > touchSensitivity ||
        Math.abs(deltaY) > touchSensitivity;

      if (isQuickTap) {
        // Quick tap = jump
        actions.jumpPlayer();
      } else if (isSwipe) {
        // Determine swipe direction
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
          // Horizontal swipe
          if (deltaX > 0) {
            actions.movePlayer(1); // Swipe right
          } else {
            actions.movePlayer(-1); // Swipe left
          }
        } else {
          // Vertical swipe
          if (deltaY < 0) {
            actions.jumpPlayer(); // Swipe up
          }
        }
      }
    },
    [state.gameRunning, state.gameOver, actions],
  );

  // Handle keyboard input for player movement
  const handleKeyPress = useCallback(
    (event: KeyboardEvent): void => {
      if (!state.gameRunning) return;

      const key = event.key.toLowerCase();

      switch (key) {
        case "a":
        case "arrowleft":
          actions.movePlayer(-1); // Move left
          break;
        case "d":
        case "arrowright":
          actions.movePlayer(1); // Move right
          break;
        case "w":
        case "arrowup":
        case " ": // Spacebar
          actions.jumpPlayer();
          break;
        default:
          break;
      }
    },
    [state.gameRunning, actions],
  );

  // Set up keyboard and touch event listeners
  useEffect(() => {
    // Get the game container element
    const gameContainer =
      document.querySelector("[data-game-container]") || document.body;

    // Keyboard events
    const handleKeyDown = (event: KeyboardEvent): void => handleKeyPress(event);

    // Touch event options
    const touchOptions: AddEventListenerOptions = {
      passive: false,
      capture: true,
    };

    // Add event listeners
    window.addEventListener("keydown", handleKeyDown);
    gameContainer.addEventListener(
      "touchstart",
      handleTouchStart,
      touchOptions,
    );
    gameContainer.addEventListener("touchmove", handleTouchMove, touchOptions);
    gameContainer.addEventListener("touchend", handleTouchEnd, touchOptions);

    // Also add to document for better coverage
    document.addEventListener("touchstart", handleTouchStart, touchOptions);
    document.addEventListener("touchmove", handleTouchMove, touchOptions);
    document.addEventListener("touchend", handleTouchEnd, touchOptions);

    // Prevent context menu on long press
    const preventContextMenu = (e: Event): void => {
      if (state.gameRunning) {
        e.preventDefault();
      }
    };

    gameContainer.addEventListener("contextmenu", preventContextMenu);
    document.addEventListener("contextmenu", preventContextMenu);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      gameContainer.removeEventListener(
        "touchstart",
        handleTouchStart,
        touchOptions,
      );
      gameContainer.removeEventListener(
        "touchmove",
        handleTouchMove,
        touchOptions,
      );
      gameContainer.removeEventListener(
        "touchend",
        handleTouchEnd,
        touchOptions,
      );
      document.removeEventListener(
        "touchstart",
        handleTouchStart,
        touchOptions,
      );
      document.removeEventListener("touchmove", handleTouchMove, touchOptions);
      document.removeEventListener("touchend", handleTouchEnd, touchOptions);
      gameContainer.removeEventListener("contextmenu", preventContextMenu);
      document.removeEventListener("contextmenu", preventContextMenu);
    };
  }, [
    handleKeyPress,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    state.gameRunning,
    state.gameOver,
  ]);

  // Random spawning function that creates mixed patterns
  const spawnRandomObject = useCallback((): void => {
    if (!state.gameRunning) return;

    const random = Math.random();

    // 60% chance for obstacles, 25% for gems, 15% for both obstacle and gem
    if (random < 0.6) {
      // Spawn obstacle(s)
      const multipleObstacles = Math.random() < 0.3; // 30% chance for multiple obstacles

      if (multipleObstacles) {
        // Spawn 2-3 obstacles in different lanes
        const numObstacles = Math.random() < 0.7 ? 2 : 3;
        const usedLanes = new Set<number>();

        for (let i = 0; i < numObstacles; i++) {
          let lane: number;
          do {
            lane = Math.floor(Math.random() * 3);
          } while (usedLanes.has(lane));

          usedLanes.add(lane);

          const obstacle: Obstacle = {
            id: nextObstacleId.current++,
            lane: lane,
            z: -20 - i * Math.random() * 5, // Slightly stagger them
            active: true,
          };
          actions.addObstacle(obstacle);
        }
      } else {
        // Single obstacle
        const obstacle: Obstacle = {
          id: nextObstacleId.current++,
          lane: Math.floor(Math.random() * 3),
          z: -20,
          active: true,
        };
        actions.addObstacle(obstacle);
      }
    } else if (random < 0.85) {
      // Spawn gem(s)
      const multipleGems = Math.random() < 0.4; // 40% chance for multiple gems

      if (multipleGems) {
        // Spawn 2-3 gems in a row or spread across lanes
        const pattern = Math.random() < 0.5 ? "row" : "spread";
        const numGems = Math.random() < 0.6 ? 2 : 3;

        if (pattern === "row") {
          // Gems in the same lane, spaced out
          const lane = Math.floor(Math.random() * 3);
          for (let i = 0; i < numGems; i++) {
            const gem: Gem = {
              id: nextGemId.current++,
              lane: lane,
              z: -15 - i * 3, // Space them out
              active: true,
            };
            actions.addGem(gem);
          }
        } else {
          // Gems spread across different lanes
          const usedLanes = new Set<number>();
          for (let i = 0; i < numGems; i++) {
            let lane: number;
            do {
              lane = Math.floor(Math.random() * 3);
            } while (usedLanes.has(lane) && usedLanes.size < 3);

            usedLanes.add(lane);

            const gem: Gem = {
              id: nextGemId.current++,
              lane: lane,
              z: -15 - Math.random() * 3,
              active: true,
            };
            actions.addGem(gem);
          }
        }
      } else {
        // Single gem
        const gem: Gem = {
          id: nextGemId.current++,
          lane: Math.floor(Math.random() * 3),
          z: -15,
          active: true,
        };
        actions.addGem(gem);
      }
    } else {
      // Spawn both obstacle and gem (challenging combo)
      const obstacle: Obstacle = {
        id: nextObstacleId.current++,
        lane: Math.floor(Math.random() * 3),
        z: -20,
        active: true,
      };

      // Ensure gem is in a different lane than obstacle
      let gemLane: number;
      do {
        gemLane = Math.floor(Math.random() * 3);
      } while (gemLane === obstacle.lane);

      const gem: Gem = {
        id: nextGemId.current++,
        lane: gemLane,
        z: -18, // Slightly closer than obstacle
        active: true,
      };

      actions.addObstacle(obstacle);
      actions.addGem(gem);
    }
  }, [state.gameRunning, actions]);

  // Check collisions between player and obstacles/gems
  const checkCollisions = useCallback((): void => {
    const playerZ = state.playerZ; // Use dynamic playerZ
    const collisionDistance = 1; // Distance threshold for collision

    // Check obstacle collisions
    state.obstacles.forEach((obstacle) => {
      const distance = Math.abs(obstacle.z - playerZ);
      const sameLane = obstacle.lane === state.playerLane;
      const playerGrounded = state.playerY < 0.5; // Player is on ground

      if (distance < collisionDistance && sameLane && playerGrounded) {
        actions.loseLife();
        actions.removeObstacle(obstacle.id);
      }
    });

    // Check gem collisions
    state.gems.forEach((gem) => {
      const distance = Math.abs(gem.z - playerZ);
      const sameLane = gem.lane === state.playerLane;

      if (distance < collisionDistance && sameLane) {
        actions.collectGem();
        actions.removeGem(gem.id);
      }
    });
  }, [
    state.obstacles,
    state.gems,
    state.playerLane,
    state.playerY,
    state.playerZ,
    actions,
  ]);

  // Update game objects positions and remove off-screen objects
  const updateGameObjects = useCallback((): void => {
    // Update obstacles
    state.obstacles.forEach((obstacle) => {
      obstacle.z += state.gameSpeed;

      // Remove obstacles that are behind the player
      if (obstacle.z > 5) {
        actions.removeObstacle(obstacle.id);
      }
    });

    // Update gems
    state.gems.forEach((gem) => {
      gem.z += state.gameSpeed;

      // Remove gems that are behind the player
      if (gem.z > 5) {
        actions.removeGem(gem.id);
      }
    });
  }, [state.obstacles, state.gems, state.gameSpeed, actions]);

  // Main game loop
  useEffect(() => {
    if (state.gameRunning) {
      gameLoopRef.current = setInterval(() => {
        // Apply gravity if player is in the air
        if (state.playerY > 0 || state.playerVelocityY !== 0) {
          actions.landPlayer();
        }
        actions.updateWorld();
        updateGameObjects();
        checkCollisions();
      }, 16); // ~60 FPS

      return () => {
        if (gameLoopRef.current) {
          clearInterval(gameLoopRef.current);
        }
      };
    }
  }, [
    state.gameRunning,
    state.playerY,
    state.playerVelocityY,
    actions,
    updateGameObjects,
    checkCollisions,
  ]);

  // Random spawning timer with variable intervals
  useEffect(() => {
    if (state.gameRunning) {
      const scheduleNextSpawn = (): void => {
        // Random interval between 800ms and 2500ms for more unpredictability
        const randomInterval = Math.random() * 800 + 400;

        spawnTimerRef.current = setTimeout(() => {
          spawnRandomObject();
          scheduleNextSpawn(); // Schedule the next spawn
        }, randomInterval);
      };

      // Start the first spawn after a short delay
      const initialDelay = setTimeout(() => {
        spawnRandomObject();
        scheduleNextSpawn();
      }, 500);

      return () => {
        clearTimeout(initialDelay);
        if (spawnTimerRef.current) {
          clearTimeout(spawnTimerRef.current);
        }
      };
    }
  }, [state.gameRunning, spawnRandomObject]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
      if (spawnTimerRef.current) clearTimeout(spawnTimerRef.current);
    };
  }, []);

  // Auto-start game when component mounts
  useEffect(() => {
    if (!state.gameRunning && !state.gameOver) {
      // Show loading screen for 2.5 seconds before starting
      const startTimer = setTimeout(() => {
        actions.startGame();
      }, 2500);

      return () => clearTimeout(startTimer);
    }
  }, [state.gameRunning, state.gameOver, actions]);

  // This component doesn't render anything, it just handles game logic
  return null;
};

export default LaneGameLogic;
