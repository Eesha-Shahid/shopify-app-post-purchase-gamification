import React, { useEffect, useRef, useState } from "react";
import { useBox3D } from "./Box3DContext";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { RotateCcw, XIcon } from "lucide-react";
import gsap from "gsap";
import { Group } from "three";
import { PRIZE_LABELS } from "@src/constants";
import { GameCheckpoint, GiftIcon, Loader } from "@src/components";
import { useGameStore } from "@src/stores/useGameStore";
import { capitalize } from "@src/utils";

interface GLTFResult {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

//* Gold Brick Model Component
const GoldBrick: React.FC = () => {
  const goldRef = useRef<Group>(null);
  const { showGoldBrick } = useBox3D();

  // Load the gold brick model
  const { scene } = useGLTF("/game_assets/3d_Box/Gold-Brick.glb") as GLTFResult;

  // Animate gold brick appearance
  useEffect(() => {
    if (showGoldBrick && goldRef.current) {

      // Start from inside the box (lower position) and very small
      gsap.set(goldRef.current.position, { x: 0, y: -0.8, z: 0 });
      gsap.set(goldRef.current.scale, { x: 0.1, y: 0.1, z: 0.1 });

      // Pop out animation - move up significantly to come out of box
      gsap.to(goldRef.current.position, {
        duration: 1.2,
        y: 1.5, // Much higher - well above the box
        ease: "back.out(2.5)",
      });

      // Scale up animation - make it MUCH larger (half the size of box)
      gsap.to(goldRef.current.scale, {
        duration: 1,
        x: 8, // Much, much larger scale
        y: 8,
        z: 8,
        ease: "back.out(1.7)",
      });
    }
  }, [showGoldBrick]);

  // Continuous rotation animation
  useFrame((state, delta) => {
    if (goldRef.current && showGoldBrick) {
      goldRef.current.rotation.y += delta * 0.5; // Slow rotation
      // Add a subtle floating motion
      goldRef.current.position.y +=
        Math.sin(state.clock.elapsedTime * 2) * 0.02;
    }
  });

  if (!showGoldBrick) return null;

  return (
    <group ref={goldRef} position={[0, -0.8, 0]}>
      {/* Add stronger glow effect with point light */}
      <pointLight
        position={[0, 0, 0]}
        color="#FFD700"
        intensity={4}
        distance={8}
      />

      {/* Gold brick model */}
      <primitive
        object={scene.clone()}
        scale={[0.1, 0.1, 0.1]} // Start small, will scale up to 8x
      />

      {/* Additional glow ring effect - make it much larger to match brick size */}
      <mesh position={[0, 0, 0]}>
        <ringGeometry args={[1.5, 2.2, 32]} />
        <meshBasicMaterial
          color="#FFD700"
          transparent
          opacity={0.4}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Add sparkle effect with additional smaller rings */}
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.2, 1.8, 16]} />
        <meshBasicMaterial
          color="#FFFF00"
          transparent
          opacity={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

//* Treasure Box Model
const TreasureBox: React.FC = () => {
  const groupRef = useRef<Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const {
    handleBoxClick,
    boxAnimationActive,
    gameStarted,
    gameOver,
    shakeCount,
    showWinModal,
    // requiredShakes,
    isShaking,
    setIsShaking,
  } = useBox3D();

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
    if (isShaking && groupRef.current && shakeCount > 0) {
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
            y: -1.5,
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
  }, [isShaking, shakeCount, setIsShaking]); // Added dependencies

  // Zoom in effect when box is about to open (only when boxAnimationActive is true)
  useEffect(() => {
    if (boxAnimationActive && groupRef.current) {
      // Zoom in slightly when box opens
      gsap.to(groupRef.current.scale, {
        duration: 0.5,
        x: 1.2,
        y: 1.2,
        z: 1.2,
        ease: "power2.out",
      });

      // Zoom back out when box closes
      const timeout = setTimeout(() => {
        if (groupRef.current) {
          gsap.to(groupRef.current.scale, {
            duration: 0.5,
            x: 1,
            y: 1,
            z: 1,
            ease: "power2.out",
          });
        }
      }, 3000); // Match the box closing timeout

      return () => clearTimeout(timeout);
    }
  }, [boxAnimationActive]); // Only trigger on boxAnimationActive change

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
  useFrame((_state, delta) => {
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

    if (showWinModal || gameOver) {
      // When prize is revealed
      gsap.to(groupRef.current.position, {
        duration: 1,
        y: 0.2,
        ease: "power3.out",
      });

      gsap.to(groupRef.current.scale, {
        duration: 1,
        x: 0.85,
        y: 0.85,
        z: 0.85,
        ease: "power3.out",
      });
    } else if (gameStarted) {
      // Reset to default position when game restarts
      gsap.to(groupRef.current.position, {
        duration: 1,
        y: -1.5,
        ease: "power2.inOut",
      });

      gsap.to(groupRef.current.scale, {
        duration: 1,
        x: 1,
        y: 1,
        z: 1,
        ease: "power2.inOut",
      });
    }
  }, [showWinModal, gameOver, gameStarted]);

  return (
    <group
      ref={groupRef}
      scale={[1, 1, 1]}
      position={[0, -1.5, 0]}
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

      {/* Gold Brick (appears when showGoldBrick is true) */}
      <GoldBrick />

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

const PrizeDisplay: React.FC = () => {
  const { currentPrize, chances, continueGame, quitGame } = useBox3D();
  const isLastChance = chances === 1;

  //* Handle mouse enter for button animations
  const handleButtonMouseEnter = (
    e: React.MouseEvent<HTMLButtonElement>,
  ): void => {
    gsap.to(e.currentTarget, {
      scale: 1.05,
      duration: 0.2,
      ease: "power2.out",
    });
  };

  //* Handle mouse leave for button animations
  const handleButtonMouseLeave = (
    e: React.MouseEvent<HTMLButtonElement>,
  ): void => {
    gsap.to(e.currentTarget, {
      scale: 1,
      duration: 0.2,
      ease: "power2.out",
    });
  };


  if (!currentPrize) return null;

  return (
    <div className="absolute bottom-24 left-1/2 text-center mb-8 space-y-6 transform -translate-x-1/2 z-20 w-full flex flex-col items-center">
      <div>
        {/* Prize Title */}
        <h2 className="!text-2xl md:!text-4xl lg:!text-5xl !font-black !mb-3 !drop-shadow-2xl animate-pulse">
          <span className="bg-gradient-to-r from-yellow-300 via-yellow-100 to-yellow-300 bg-clip-text text-transparent">
            {currentPrize?.message && currentPrize.message.trim() !== ""
              ? currentPrize.message
              : `You won a ${capitalize(PRIZE_LABELS[currentPrize.type])}!`}
          </span>
        </h2>
        
        {/* Decorative sparkles */}
        <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 flex gap-4">
          <span className="text-yellow-300 text-2xl animate-bounce">✨</span>
          <span className="text-yellow-300 text-2xl animate-bounce" style={{ animationDelay: '0.2s' }}>⭐</span>
          <span className="text-yellow-300 text-2xl animate-bounce" style={{ animationDelay: '0.4s' }}>✨</span>
        </div>
      </div>

      {/* Coupon Code */}
      {currentPrize.type === 1 && (currentPrize as any).discountCode && (
        <div className="space-y-2">
          <p className="text-yellow-200 text-sm md:text-base font-semibold">
            Your Discount Code:
          </p>
          <div
            className="inline-flex items-center justify-center bg-gray-50/30 text-black font-bold px-8 py-3 
                      rounded-xl text-xl md:text-3xl tracking-wider shadow-lg cursor-pointer
                      hover:scale-105 transition-transform duration-200"
          >
            {(currentPrize as any).discountCode}
          </div>
          <p className="text-yellow-200 text-xs opacity-70">Click to copy</p>
        </div>
      )} 

      {/* Action Button */}
      <button
        onClick={!isLastChance ? continueGame : quitGame}
        onMouseEnter={handleButtonMouseEnter}
        onMouseLeave={handleButtonMouseLeave}
        className="flex items-center justify-center h-14 px-8 
                  bg-yellow-600! hover:bg-yellow-500! 
                  text-white text-lg md:text-xl font-bold 
                  rounded-xl border border-yellow-300! shadow-lg 
                  cursor-pointer transition-all duration-200 
                  min-w-[230px] text-center"
      >
        {!isLastChance ? "Play Again" : "Close Game"}
      </button>
    </div>
  );
};

//* Game Over Modal Component
const GameOverModal: React.FC = () => {
  const { resetGame } = useBox3D();

  return (
    <div className="absolute top-0 left-0 right-0 bottom-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-8 shadow-2xl max-w-md w-full mx-4">
        <div className="text-center">
          <h2 className="!text-3xl !font-bold text-red-600 !mb-4">
            Game Over!
          </h2>
          <p className="text-gray-600 !mb-6">
            You've used all your chances! Better luck next time.
          </p>
          <button
            onClick={resetGame}
            className="bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200 flex items-center gap-2 mx-auto cursor-pointer"
          >
            <RotateCcw size={20} />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
};

//* Chance Display Component
const ChanceDisplay: React.FC = () => {
  const { chances } = useBox3D();
  return (
    <div className="absolute top-8 left-1/2 transform -translate-x-1/2 z-10 text-center mb-8 bg-gray-600/40 px-5 py-2 rounded-lg">
      <h1 className="!text-2xl md:!text-4xl !font-bold text-white !mb-4 !drop-shadow-lg">
        Break the 3D Treasure Box
      </h1>
      <p className="!text-lg md:!text-xl text-white !drop-shadow-md">
        You have {chances} chances. Shake the box to find the treasure!
      </p>
    </div>
  );
};

// * Shake Display Component
const ShakeDisplay: React.FC = () => {
  const { shakeCount, requiredShakes, showWinModal, gameOver } = useBox3D();
  if (showWinModal || gameOver) return null;
  return (
    <div
      className="absolute bottom-50 left-1/2 -translate-x-1/2 
                 bg-yellow-300/20 border border-yellow-400/30 
                 rounded-lg bord text-yellow-200 px-4 py-2
                 text-sm md:text-base shadow-md backdrop-blur-md"
    >
      <div className="flex justify-center items-center gap-2 mt-1 text-white text-sm md:text-base">
        <span className="opacity-80">Shakes:</span>
        <span className="font-semibold">
          {shakeCount}/{requiredShakes}
        </span>
      </div>
    </div>
  );
};

const BoxMainGame: React.FC = () => {
  const gameSession = useGameStore(s => s.gameSession);
  const widgetSettings = useGameStore((s) => s.widgetSettings);
  const { prizes, chances, gameStarted, startGame, gameOver, showWinModal } = useBox3D();

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-white/80 flex items-center justify-center p-4 z-100">
      <div className="bg-white text-black p-10 rounded-4xl max-w-lg w-full min-h-[600px] flex flex-col gap-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <p className="text-2xl font-bold">Prizes You Can Win</p>
          <XIcon className="cursor-pointer" onClick={() => setShowInstructions(false)}/>
        </div>

        {/* Prize list */}
        <div className="flex flex-col gap-4">
          {prizes.map((prize, index) => {
            if (prize.type === 4) return null;

            return (
              <div key={index} className="flex items-center gap-3">
                <img
                  src={prize.imageFile?.url as string ?? "/game_assets/treasure_box/box_prize1.png"}
                  alt={prize.name}
                  className="w-20 h-20 object-contain"
                />
                <p className="text-xl">
                  {prize.name}
                </p>
              </div>
            );
          })}
        </div>

        {/* Bottom text */}
        <div className="mt-auto flex flex-col gap-3">
          <span className="text-lg font-bold">
            The more you shop, the more chances you get to win!
          </span>
          <span className="text-lg">
            For every <strong>$100 spent</strong>, you’ll earn{" "}
            <strong>1 Game Credit</strong>. Use your Game Credits to unlock exciting
            games and stand a chance to win exclusive prizes with every play.
          </span>
        </div>
      </div>
    </div>
  )

  if (gameSession.status === 'loading') {
    return <Loader/>
  }

  return (
    <div className="relative w-full h-screen overflow-hidden">
      <div
        style={{
          background: chances === 3 || showWinModal || gameOver ? "rgba(0,0,0,0.5)" : "transparent",
          borderRadius: "0.5rem",
          height: "100%",
        }}
      >
      <Scene3D />
      <ShakeDisplay />

      <GameCheckpoint
        game={{
          name: 'Treasure Box Game',
          detail: 'Click on the treasure box to open it! You have 3 chances to find the treasure.',
          status: gameStarted ? 'started' : 'idle',
          onStart: startGame
        }}
      />

       {/* Game Prize Instructions */}
      {widgetSettings && widgetSettings.iconDisplay && (
        <GiftIcon
          top={widgetSettings?.verticalPosVal}
          offset={widgetSettings?.horizontalPosVal}
          side={widgetSettings.position}
          bgColor={widgetSettings.iconBg}
          iconColor={widgetSettings.iconColor}
          onClick={() => setShowInstructions(!showInstructions)}
        />
      )}

      {showInstructions && <InstructionModal/>}

      {/* Chances Display */}
      {gameStarted && !gameOver && <ChanceDisplay />}

      {/* Win Modal */}
      {showWinModal && !gameOver && <PrizeDisplay />}

      {/* Game Over Modal */}
      {gameOver && <GameOverModal />}

      {/* Footer */}
      <footer className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-10 w-full py-4 flex justify-center">
        <div className="flex items-center justify-center gap-2">
          <span className="text-white text-xs md:text-base font-normal">Powered by</span>
          <img 
            src="/logos/logo-white.png" 
            alt="ShopXR Logo" 
            className="h-4 md:h-6 object-contain"
          />
        </div>
      </footer>

      </div>
    </div>
  );
};

export default BoxMainGame;
