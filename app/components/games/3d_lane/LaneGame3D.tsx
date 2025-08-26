import React, { useRef } from "react";
import { Canvas, useFrame, RootState } from "@react-three/fiber";
import {
  useGame,
  Obstacle as ObstacleType,
  Gem as GemType,
} from "./LaneGameContext";
import * as THREE from "three";
import { Mesh, Material } from "three";

// Player character component (simple cube for now)
function Player(): JSX.Element {
  const { state } = useGame();
  const playerRef = useRef<Mesh>(null);

  // Adjusted lane positions to keep ball in viewport (-1.5, 0, 1.5 instead of -2, 0, 2)
  const lanePositions = [-1.5, 0, 1.5];

  useFrame(() => {
    if (playerRef.current) {
      // Smooth movement between lanes
      const targetX = lanePositions[state.playerLane];
      playerRef.current.position.x = lerp(
        playerRef.current.position.x,
        targetX,
        0.1,
      );

      // Smoothly interpolate Y position for jumping
      const targetY = state.playerY + 0.3; // Add 0.3 for ball radius
      playerRef.current.position.y = lerp(
        playerRef.current.position.y,
        targetY,
        0.2, // Smoothing factor for vertical motion
      );

      // Update Z position for forward jump
      playerRef.current.position.z = state.playerZ;

      // Rolling rotation effect based on forward movement
      playerRef.current.rotation.x += state.gameSpeed * 10; // Roll forward

      // Slight rotation when changing lanes for dynamic effect
      const rotationSpeed = (targetX - playerRef.current.position.x) * 0.5;
      playerRef.current.rotation.z += rotationSpeed * 0.1;
    }
  });

  return (
    <mesh ref={playerRef} position={[0, 0.3, 0]} castShadow>
      <sphereGeometry args={[0.3, 32, 32]} />
      <meshStandardMaterial
        color="#4F46E5"
        metalness={0.3}
        roughness={0.4}
        emissive="#1E1B4B"
        emissiveIntensity={0.1}
      />
    </mesh>
  );
}

// Obstacle component (red cube)
interface ObstacleProps {
  obstacle: ObstacleType;
}

function Obstacle({ obstacle }: ObstacleProps): JSX.Element {
  const obstacleRef = useRef<Mesh>(null);
  const lanePositions = [-1.5, 0, 1.5]; // Match player lane positions

  useFrame(() => {
    if (obstacleRef.current) {
      obstacleRef.current.position.z = obstacle.z;
    }
  });

  return (
    <mesh
      ref={obstacleRef}
      position={[lanePositions[obstacle.lane], 0.5, obstacle.z]}
    >
      <boxGeometry args={[0.6, 1, 0.6]} />
      <meshStandardMaterial color="#EF4444" />
    </mesh>
  );
}

// Gem component (yellow rotating gem)
interface GemProps {
  gem: GemType;
}

function Gem({ gem }: GemProps): JSX.Element {
  const gemRef = useRef<Mesh>(null);
  const lanePositions = [-1.5, 0, 1.5]; // Match player lane positions

  useFrame((state: RootState) => {
    if (gemRef.current) {
      // Update position
      gemRef.current.position.z = gem.z;

      // Rotate gem and make it float
      gemRef.current.rotation.y += 0.05;
      gemRef.current.position.y =
        0.5 + Math.sin(state.clock.elapsedTime * 3) * 0.2;
    }
  });

  return (
    <mesh ref={gemRef} position={[lanePositions[gem.lane], 0.5, gem.z]}>
      <octahedronGeometry args={[0.3]} />
      <meshStandardMaterial
        color="#F59E0B"
        emissive="#F59E0B"
        emissiveIntensity={0.2}
      />
    </mesh>
  );
}

// Ground/Track component with infinite scrolling
function Track(): JSX.Element {
  const { state } = useGame();
  const trackMaterialRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    // Animate the texture to create moving effect (road moves backward as player runs forward)
    if (trackMaterialRef.current && trackMaterialRef.current.map) {
      trackMaterialRef.current.map.offset.y = -(state.worldZ * 0.05) % 1;
    }
  });

  // Create a simple canvas texture for road markings
  const createRoadTexture = (): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Could not get 2D context from canvas");
    }

    // Dark asphalt background
    ctx.fillStyle = "#2D3748";
    ctx.fillRect(0, 0, 256, 256);

    // Road markings - dashed lines
    ctx.fillStyle = "#FFFFFF";
    for (let i = 0; i < 256; i += 40) {
      ctx.fillRect(120, i, 16, 20); // Center dashed line
    }

    // Road texture
    ctx.fillStyle = "#1A202C";
    for (let i = 0; i < 256; i += 8) {
      for (let j = 0; j < 256; j += 8) {
        if (Math.random() > 0.7) {
          ctx.fillRect(j, i, 2, 2); // Small random dots for texture
        }
      }
    }

    return canvas;
  };

  const roadTexture = new THREE.CanvasTexture(createRoadTexture());
  roadTexture.wrapS = THREE.RepeatWrapping;
  roadTexture.wrapT = THREE.RepeatWrapping;
  roadTexture.repeat.set(1, 4); // Repeat texture

  return (
    <group>
      {/* Create seamless infinite track segments */}
      {Array.from({ length: 10 }, (_, i) => {
        const segmentZ = (i - 5) * 20 - (state.worldZ % 20);

        return (
          <group key={i}>
            {/* Main track segment with animated texture */}
            <mesh position={[0, -0.5, segmentZ]}>
              <boxGeometry args={[6, 0.1, 20]} />
              <meshStandardMaterial
                ref={i === 5 ? trackMaterialRef : undefined}
                map={roadTexture}
                color="#374151"
              />
            </mesh>

            {/* Lane dividers for this segment */}
            <mesh position={[-0.75, -0.4, segmentZ]}>
              <boxGeometry args={[0.1, 0.1, 20]} />
              <meshStandardMaterial color="#FBBF24" />
            </mesh>
            <mesh position={[0.75, -0.4, segmentZ]}>
              <boxGeometry args={[0.1, 0.1, 20]} />
              <meshStandardMaterial color="#FBBF24" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// Environment/Background
function Environment(): JSX.Element {
  return (
    <group>
      {/* Ambient lighting */}
      <ambientLight intensity={0.6} />

      {/* Directional light (sun) */}
      <directionalLight
        position={[10, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
    </group>
  );
}

// Camera controller for closer, smoother following
function CameraController(): JSX.Element | null {
  const { state } = useGame();

  useFrame(({ camera }) => {
    // Much closer camera position for better visibility
    const targetX = (state.playerLane - 1) * 0.2; // Reduced camera offset
    camera.position.x = lerp(camera.position.x, targetX, 0.08);
    camera.position.y = lerp(camera.position.y, 2.5, 0.08); // Lower camera height
    camera.position.z = lerp(camera.position.z, 4, 0.08); // Much closer to player

    // Look at player with slight forward bias
    camera.lookAt(targetX, 0.5, -2);
  });

  return null;
}

// Utility function for smooth interpolation
function lerp(start: number, end: number, factor: number): number {
  return start + (end - start) * factor;
}

const LaneGame3D: React.FC = () => {
  const { state } = useGame();

  return (
    <div className="w-full h-full bg-gray-400">
      <Canvas
        shadows
        camera={{
          position: [0, 2.5, 4], // Much closer initial camera position
          fov: 75,
          near: 0.1,
          far: 1000,
        }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.setClearColor("#717b8c"); // Ensure gray background
        }}
      >
        {/* Camera controller */}
        <CameraController />

        {/* Game environment */}
        <Environment />

        {/* Track/Ground */}
        <Track />

        {/* Player */}
        {state.gameRunning && <Player />}

        {/* Obstacles */}
        {state.obstacles.map((obstacle) => (
          <Obstacle key={obstacle.id} obstacle={obstacle} />
        ))}

        {/* Gems */}
        {state.gems.map((gem) => (
          <Gem key={gem.id} gem={gem} />
        ))}

        {/* Fog for depth effect */}
        <fog attach="fog" args={["#9CA3AF", 10, 70]} />
      </Canvas>
    </div>
  );
};

export default LaneGame3D;
