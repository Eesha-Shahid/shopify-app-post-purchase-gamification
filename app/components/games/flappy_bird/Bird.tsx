import React from "react";
import { GAME_CONFIG, IMAGE_PATHS } from "./GameConfig";

export type GameState = "menu" | "playing" | "gameOver";

interface BirdProps {
  y: number;
  gameState: GameState;
  velocity: number;
}

const Bird: React.FC<BirdProps> = ({ y, gameState, velocity }) => {
  // Calculate rotation based on velocity
  // When going up (negative velocity), tilt upward (negative rotation)
  // When falling down (positive velocity), tilt downward (positive rotation)
  const getRotation = (): number => {
    if (gameState !== "playing") return 0;

    // Clamp velocity to reasonable range for rotation calculation
    const clampedVelocity = Math.max(-8, Math.min(8, velocity));
    // Convert velocity to rotation angle (multiply by 4 for more pronounced effect)
    return clampedVelocity * 4;
  };

  return (
    <div
      className="absolute transition-transform duration-75"
      style={{
        left: "100px",
        top: `${y}px`,
        width: `${GAME_CONFIG.BIRD_SIZE}px`,
        height: `${GAME_CONFIG.BIRD_SIZE}px`,
        transform: `rotate(${getRotation()}deg)`,
        backgroundImage: `url(${IMAGE_PATHS.BIRD})`,
        backgroundSize: "contain",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
      }}
    ></div>
  );
};

export default Bird;
