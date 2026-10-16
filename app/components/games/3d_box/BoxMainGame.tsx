/* eslint-disable react/no-unknown-property */
import React, { useEffect, useRef, useState } from "react";
import { useBox3D } from "./Box3DContext";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, ThreeEvent, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Play, XIcon } from "lucide-react";
import gsap from "gsap";
import { Group } from "three";
import { GiftIcon } from "app/components/settings";
import { getFileUrl } from "app/utils/file";
import { getGameHeader } from "app/utils/game";

interface GLTFResult {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

//* Treasure Box Model
const TreasureBox: React.FC = () => {
  const { viewport } = useThree();
  const groupRef = useRef<Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const {
    handleBoxClick,
    currentPrize,
    boxAnimationActive,
    gameStarted,
    gameOver,
    showWinModal,
    isShaking,
    setIsShaking,
  } = useBox3D();

  const mediumHeight = 8;
  const largeHeight = 10;
  const descriptionLength = currentPrize?.message?.length;

  // Base responsive values
  const baseY = 0.5;
  const baseScale = 1;
  
  // Revealed responsive values
  let revealedY = viewport.height <= mediumHeight ? 2.5 : viewport.height <= largeHeight ? 2.3 : 1.5;
  revealedY += descriptionLength ? descriptionLength < 50 ? -1 : descriptionLength < 100 ? -0.5 : 0 : 0;
  let revealedScale = viewport.height <= mediumHeight ? 0.5 : viewport.height <= largeHeight ? 0.7 : 0.8;
  revealedScale += descriptionLength ? descriptionLength < 50 ? 0.2 : descriptionLength < 100 ? 0.1 : 0 : 0;

  // Loading 3d model
  const { scene, animations } = useGLTF(
    "/game_assets/3d_Box/Treasure-Box.glb",
  ) as GLTFResult;

  // Custom click handler with debugging
  const onBoxClick = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation();

    // Only handle click if game conditions are met
    if (gameStarted && !gameOver && !boxAnimationActive && !isShaking) {
      handleBoxClick();
    }
  };

  // Pointer over handler
  const onPointerOver = (e: ThreeEvent<PointerEvent>): void => {
    e.stopPropagation();
    if (gameStarted && !gameOver && !boxAnimationActive) {
      document.body.style.cursor = "pointer";
    }
  };

  // Pointer out handler
  const onPointerOut = (e: ThreeEvent<PointerEvent>): void => {
    e.stopPropagation();
    document.body.style.cursor = "auto";
  };

  // GSAP shake animation effect - very fast and hard shake on every click
  useEffect(() => {
    if (isShaking && groupRef.current) {
      // Fixed fast and hard shake intensity
      const intensity = 0.4; // High intensity for hard shaking
      const duration = 0.08; // Super fast shake duration

      // Kill any existing animations to prevent conflicts
      gsap.killTweensOf(groupRef.current.rotation);
      gsap.killTweensOf(groupRef.current.position);

      // Create very fast, hard shake animation with GSAP - rotation shake
      gsap.to(groupRef.current.rotation, {
        duration: duration,
        x: `+=${(Math.random() - 0.5) * intensity}`,
        y: `+=${(Math.random() - 0.5) * intensity}`,
        z: `+=${(Math.random() - 0.5) * intensity}`,
        ease: "power4.inOut", // Sharp, aggressive easing
        yoyo: true,
        repeat: 10, // Even more repeats for super intense shaking
        onComplete: () => {
          // Return to original rotation very quickly
          gsap.to(groupRef.current!.rotation, {
            duration: 0.05,
            x: 0,
            y: 0,
            z: 0,
            ease: "power2.out",
          });
        },
      });

      // Add position shake for more dramatic effect
      gsap.to(groupRef.current.position, {
        duration: duration,
        x: `+=${(Math.random() - 0.5) * intensity}`,
        z: `+=${(Math.random() - 0.5) * intensity}`,
        ease: "power4.inOut", // Sharp, aggressive easing
        yoyo: true,
        repeat: 10, // Even more repeats for super intense shaking
        onComplete: () => {
          // Return to original position very quickly
          gsap.to(groupRef.current!.position, {
            duration: 0.05,
            x: 0,
            y: baseY,
            z: 0,
            ease: "power2.out",
            onComplete: () => {
              // Set isShaking to false after shake completes
              setIsShaking(false);
            },
          });
        },
      });
    }
  }, [isShaking, setIsShaking]); // Added dependencies

  useEffect(() => {
    if (animations && animations.length > 0 && scene) {
      // Create animation mixer
      mixerRef.current = new THREE.AnimationMixer(scene);

      // Get the animation
      const action = mixerRef.current.clipAction(animations[0]);
      actionRef.current = action;

      // Configure animation
      action.setLoop(THREE.LoopOnce, 1); // play animation only once
      action.clampWhenFinished = true; // Keep the final frame when finished
    }

    // Cleanup function
    return () => {
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
      }
    };
  }, [animations, scene]);

  // Handle Box Animations
  useFrame((state, delta) => {
    if (groupRef.current) {
      // Add subtle floating animation
      //   boxRef.current.position.y = Math.sin(state.clock.elapsedTime) * 0.1;

      // Update animation mixer
      if (mixerRef.current) {
        mixerRef.current.update(delta);
      }
    }
  });

  // Handle animation trigger when boxAnimationActive changes
  useEffect(() => {
    if (actionRef.current) {
      if (boxAnimationActive) {
        // Play the opening animation
        actionRef.current.reset();
        actionRef.current.play();
      } else {
        // Reset to closed position
        actionRef.current.stop();
        actionRef.current.reset();
      }
    }
  }, [boxAnimationActive]);

  // Make all meshes in the scene clickable
  useEffect(() => {
    if (scene) {
      scene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          // Enable raycast for all meshes
          child.raycast = THREE.Mesh.prototype.raycast;
        }
      });
    }
  }, [scene]);

  // Move box higher and scale down when prize is revealed
  useEffect(() => {
    if (!groupRef.current) return;

    if (showWinModal) {
      // When prize is revealed
      gsap.to(groupRef.current.position, {
        duration: 1,
        y: revealedY,
        ease: "power3.out",
      });

      gsap.to(groupRef.current.scale, {
        duration: 1,
        x: revealedScale,
        y: revealedScale,
        z: revealedScale,
        ease: "power3.out",
      });
    } else if (gameStarted) {
      // Reset to default position when game restarts
      gsap.to(groupRef.current.position, {
        duration: 1,
        y: baseY,
        ease: "power2.inOut",
      });

      gsap.to(groupRef.current.scale, {
        duration: 1,
        x: baseScale,
        y: baseScale,
        z: baseScale,
        ease: "power2.inOut",
      });
    }
  }, [showWinModal, gameStarted]);

  return (
    <group
      ref={groupRef}
      scale={[baseScale, baseScale, baseScale]}
      position={[0, baseY, 0]}
      onClick={onBoxClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <primitive object={scene} />
    </group>
  );
};

//* 3D Scene to show box model
const Scene3D: React.FC = () => {
  return (
    <Canvas
      camera={{
        position: [5, 4, 15],
        fov: 50,
      }}
      className="w-full h-full"
    >
      <ambientLight intensity={0.7} color="#ffffff" />

      <directionalLight
        position={[10, 10, 10]}
        intensity={1}
        color="#ffffff"
        castShadow
      />

      <pointLight position={[-10, -10, -10]} intensity={0.8} color="#ffd700" />

      <spotLight
        position={[0, 10, 0]}
        angle={0.3}
        penumbra={1}
        intensity={0.8}
        color="#ffffff"
        castShadow
      />

      {/* 3D Treasure Box */}
      <TreasureBox />

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableRotate={true}
        minDistance={3}
        maxDistance={10}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI - Math.PI / 6}
      />
    </Canvas>
  );
};

//* Start game modal component
const StartGameModal: React.FC = () => {
  const { startGame } = useBox3D();
  return (
    <div className="absolute top-0 bottom-0 left-0 right-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-8 shadow-2xl max-w-md w-full mx-4">
        <div className="text-center">
          <h1 className="text-3xl! font-bold! text-gray-700 mb-4!">
            3D Treasure Box Game
          </h1>
          <p className="text-gray-600 mb-6! text-lg!">
            Click on the treasure box to open it and win amazing prizes. You
            have 3 game credits.
          </p>
          <button
            onClick={startGame}
            className="bg-black! hover:bg-gray-800! text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200 flex items-center gap-2 mx-auto cursor-pointer"
          >
            <Play size={20} />
            Start Game
          </button>
        </div>
      </div>
    </div>
  );
};

//* Win Modal Component
const PrizeDisplay: React.FC = () => {
  const { chances, continueGame, currentPrize } = useBox3D();

  return (
    <div className="absolute bottom-20 md:bottom-32 left-1/2 -translate-x-1/2 w-full flex items-center justify-center z-50 px-8">
      <div className="text-center">
        {/* Prize Title */}
        <h2 className="text-sm sm:text-lg md:text-xl font-black! drop-shadow-2xl! animate-pulse mb-12!">
          <span className="bg-gradient-to-r from-yellow-300 via-yellow-100 to-yellow-300 bg-clip-text text-transparent">
            {currentPrize?.message}
          </span>
        </h2>
        {chances >= 1 && (
          <button
            onClick={continueGame}
            className="bg-yellow-600! hover:bg-yellow-500! border border-yellow-300! text-white font-semibold py-2 px-6 rounded-lg transition-all shadow-lg duration-200 cursor-pointer"
          >
            Play Again
          </button>
        )}
      </div>
    </div>
  );
};

//* Chance Display Component
const ChanceDisplay: React.FC = () => {
  const { chances } = useBox3D();
  return (
    <div
      className="relative z-10 text-center px-4 rounded-lg"
      style={{ paddingBlock: "2rem" }}
    >
      <h1 className="text-2xl! md:text-4xl! font-bold! text-white mb-4! drop-shadow-lg!">
        3D Treasure Box Game
      </h1>
      <p className="text-lg! md:text-xl! text-white drop-shadow-md!">
        {getGameHeader(chances ?? 0)}
      </p>
    </div>
  );
};

const BoxMainGame: React.FC = () => {
  const {
    prizes,
    widgetSettings,
    chances,
    gameStarted,
    gameOver,
    showWinModal,
  } = useBox3D();

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-white/80 flex items-center justify-center p-3 z-100">
      <div className="bg-white text-black p-10 rounded-3xl max-w-sm w-full flex flex-col gap-3 max-h-[85%] overflow-y-auto ">
        {/* Header */}
        <div className="flex justify-between items-center sticky mb-3">
          <p className="text-lg font-bold">Prizes You Can Win</p>
          <XIcon
            className="text-sm cursor-pointer"
            onClick={() => setShowInstructions(false)}
          />
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto py-4 flex-1 custom-scrollbar
          [&::-webkit-scrollbar]:w-1.5
          [&::-webkit-scrollbar-track]:bg-transparent
          [&::-webkit-scrollbar-thumb]:bg-gray-500
          [&::-webkit-scrollbar-thumb]:rounded-full"
        >

          {/* Prize list */}
          <div className="flex flex-col gap-2 pr-2">
            {prizes.map((prize, index) => {
              if (prize.type === 4) return null;

              return (
                <div key={index} className="flex items-center gap-2">
                  <img
                    src={
                      getFileUrl(prize.imageFile) ??
                      "/game_assets/treasure_box/box_prize1.png"
                    }
                    alt={prize.name}
                    className="w-18 h-18 object-contain"
                  />
                  <p className="text-md">{prize.name}</p>
                </div>
              );
            })}
          </div>

          {/* Bottom text */}
          <div className="flex flex-col gap-3 mt-3">
            <span className="text-md font-bold">
              The more you shop, the more chances you get to win!
            </span>
            <span className="text-md">
              For every{" "}
              <strong>${widgetSettings?.creditPerAmount} spent</strong>
              {widgetSettings?.scopeType === "SPECIFIC" &&
               widgetSettings.scopedResources &&
               widgetSettings.scopedResources.length > 0 && (
                <> on <strong>
                  {widgetSettings.scopedResources.map((r: any) =>
                    r.variantTitles?.length ? `${r.title} (${r.variantTitles.join(', ')})` : r.title
                  ).join(', ')}
                </strong></>
              )}
              , you&apos;ll earn <strong>1 Game Credit</strong>. Use your Game Credits to
              unlock exciting games and stand a chance to win exclusive prizes
              with every play.
            </span>
          </div>

        </div>
      </div>
    </div>
  );

  return (
    <div
      className="relative flex flex-col relative"
      style={{
        background:
          chances === 3 || showWinModal || gameOver
            ? "rgba(0,0,0,0.5)"
            : "transparent",
      }}
    >
      {/* Chances Display */}
      <ChanceDisplay />

      {/* Instruction Modal */}
      {showInstructions && <InstructionModal />}

      {/* Start Game Modal */}
      {!gameStarted && <StartGameModal />}

      {/* Win Modal */}
      {showWinModal && <PrizeDisplay />}

      <div className="relative flex-1 min-h-[600px]">
        <div className="w-full h-[600px]">
          <Scene3D />
        </div>
        {/* Game Prize Instructions */}
        {widgetSettings && widgetSettings.iconDisplay === "enabled" && (
          <GiftIcon
            top={widgetSettings?.verticalPosVal}
            offset={widgetSettings?.horizontalPosVal}
            side={widgetSettings.position}
            bgColor={widgetSettings.iconBg}
            iconColor={widgetSettings.iconColor}
            onClick={() => setShowInstructions(!showInstructions)}
          />
        )}
      </div>

      {/* Footer */}
      <footer className="absolute bottom-2 left-1/2 transform -translate-x-1/2 z-10 w-full py-2 flex justify-center">
        <div className="flex items-center justify-center">
          <span className="text-white text-sm font-normal">Powered by</span>
          <img
            src="/assets/logos/shopxr white logo - ecommerce post checkout purchase gamification software solution for shopify wordpress woocommerce.png"
            alt="ShopXR Logo"
            className="h-[20px] object-contain"
          />
        </div>
      </footer>
    </div>
  );
};

export default BoxMainGame;
