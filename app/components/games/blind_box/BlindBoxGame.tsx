import React, { useState, useRef, useEffect } from "react";
import { gsap } from "gsap";
import { useBlindBox } from "./BlindBoxContext";
import { X, RotateCcw, XIcon } from "lucide-react";
import { GameOverModalProps, TreasureBoxProps } from "./types";
import { IPrize } from "app/definitions/types";
import { GiftIcon } from "app/components/settings";

function GameOverModal({
  isOpen,
  onClose,
  onPlayAgain,
}: GameOverModalProps): JSX.Element | null {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-8 max-w-sm w-full mx-4 text-center shadow-2xl">
        <div className="!mb-6">
          <div className="!text-3xl !font-bold text-gray-800 !mb-2">
            Game Over!
          </div>
          <div className="text-gray-600">Thanks for playing!</div>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={onPlayAgain}
            className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 px-6 rounded-lg
                     transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw size={20} />
            Play Again
          </button>

          <button
            onClick={onClose}
            className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-3 px-6 rounded-lg
                     transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <X size={20} />
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function TreasureBox({
  index,
  isSelected,
  onClick,
  disabled,
  boxRef,
}: TreasureBoxProps): JSX.Element {
  return (
    <div
      ref={boxRef}
      className={`cursor-pointer transition-transform duration-200 hover:scale-105
                 ${disabled ? "cursor-not-allowed opacity-50" : ""}
                 ${isSelected ? "z-20" : "z-10"}`}
      onClick={() => !disabled && onClick(index)}
    >
      <img
        src="/game_assets/blind_box/blind_box.png"
        alt={`Treasure Box ${index + 1}`}
        className="w-36 h-36 md:w-48 md:h-48 object-contain drop-shadow-lg"
        draggable={false}
      />
    </div>
  );
}

// Main game component with integrated animation logic
export default function BlindBoxGame(): JSX.Element {
  const {
    remainingChances,
    totalChances,
    prizes,
    widgetSettings,
    gamePhase,
    selectedBoxIndex,
    currentPrize,
    isAnimating,
    selectBox,
    playAgain,
    resetGame,
    setAnimating,
    PRIZE_DETAILS,
  } = useBlindBox();

  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  // Refs for animations
  const boxRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);
  const prizeRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const boxContainerRef = useRef<HTMLDivElement | null>(null);

  // Handle animations when box is selected
  useEffect(() => {
    if (gamePhase === "boxSelected" && selectedBoxIndex >= 0) {
      // Check if all refs are assigned
      if (
        boxRefs.current[selectedBoxIndex] &&
        boxRefs.current.every((ref, i) => i === selectedBoxIndex || ref)
      ) {
        animateBoxSelection();
      } else {
        console.warn(
          "Box refs not fully assigned:",
          boxRefs.current.map((ref) => (ref ? "Assigned" : "Null")),
        );
        // Optionally delay animation until refs are ready
        const checkRefs = setInterval(() => {
          if (
            boxRefs.current[selectedBoxIndex] &&
            boxRefs.current.every((ref, i) => i === selectedBoxIndex || ref)
          ) {
            clearInterval(checkRefs);
            animateBoxSelection();
          }
        }, 100);
        return () => clearInterval(checkRefs);
      }
    }
  }, [gamePhase, selectedBoxIndex]);

  // Reset animations when starting new game
  useEffect(() => {
    if (gamePhase === "initial") {
      resetAnimations();
    }
  }, [gamePhase]);

  // Animation sequence for box selection and prize reveal
  const animateBoxSelection = (): void => {
    const selectedBox = boxRefs.current[selectedBoxIndex];
    const otherBoxes = boxRefs.current.filter(
      (_, index) => index !== selectedBoxIndex,
    );

    if (!selectedBox) {
      console.error("Selected box ref not found");
      return;
    }

    setAnimating(true);

    const tl = gsap.timeline();

    // Step 1: Move selected box up to reveal prize
    tl.to(selectedBox, {
      y: -100,
      duration: 0.8,
      ease: "power2.out",
    });

    // Step 2: Show prize with fade-in effect if prizeRef exists
    if (prizeRef.current) {
      tl.to(
        prizeRef.current,
        {
          opacity: 1,
          scale: 1,
          duration: 0.5,
          ease: "back.out(1.7)",
        },
        "-=0.3",
      );
    }

    // Step 3: Zoom in selected box and center it on the screen
    tl.to(
      selectedBox,
      {
        scale: 2,
        duration: 1,
        ease: "power2.inOut",
        position: "absolute",
        left: "50%",
        top: "50%",
        xPercent: -50,
        yPercent: -50,
        delay: 1,
      },
      "-=0.3",
    )
      // Step 4: Fade out other boxes
      .to(
        otherBoxes.filter((box) => box),
        {
          opacity: 0,
          scale: 0.8,
          duration: 0.5,
          ease: "power2.out",
        },
        "-=0.8",
      )
      // Step 5: Ensure animation completes
      .call(() => {
        setAnimating(false);
      });
  };

  // Reset all animations to initial state
  const resetAnimations = (): void => {
    boxRefs.current.forEach((box) => {
      if (box) {
        gsap.set(box, {
          x: 0,
          y: 0,
          scale: 1,
          opacity: 1,
          position: "relative",
          left: "auto",
          top: "auto",
          xPercent: 0,
          yPercent: 0,
          clearProps: "all",
        });
      }
    });

    // Reset box container
    if (boxContainerRef.current) {
      gsap.set(boxContainerRef.current, {
        x: 0,
        clearProps: "all",
      });
    }

    // Reset prize display
    if (prizeRef.current) {
      gsap.set(prizeRef.current, {
        opacity: 0,
        scale: 0.8,
      });
    }
  };

  // Handle box click
  const handleBoxClick = (boxIndex: number): void => {
    if (gamePhase === "initial" && !isAnimating) {
      selectBox(boxIndex);
    }
  };

  // Handle play again button
  const handlePlayAgain = (): void => {
    if (remainingChances > 0) {
      playAgain();
    } else {
      setShowGameOverModal(true);
    }
  };

  // Handle game over modal actions
  const handleModalPlayAgain = (): void => {
    setShowGameOverModal(false);
    resetGame();
  };

  const handleModalClose = (): void => {
    setShowGameOverModal(false);
  };

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-white/80 flex items-center justify-center p-3 z-100">
      <div className="bg-white text-black p-10 rounded-3xl max-w-sm w-full min-h-[500px] flex flex-col gap-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <p className="text-lg font-bold">Prizes You Can Win</p>
          <XIcon
            className="text-sm cursor-pointer"
            onClick={() => setShowInstructions(false)}
          />
        </div>

        {/* Prize list */}
        <div className="flex flex-col gap-2">
          {prizes.map((prize: IPrize, index: number) => {
            if (prize.type === 4) return null;

            return (
              <div key={index} className="flex items-center gap-2">
                <img
                  src={
                    (prize.imageFile?.url as string) ??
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
        <div className="mt-auto flex flex-col gap-3">
          <span className="text-md font-bold">
            The more you shop, the more chances you get to win!
          </span>
          <span className="text-md">
            For every <strong>${widgetSettings?.creditPerAmount} spent</strong>, you’ll earn{" "}
            <strong>1 Game Credit</strong>. Use your Game Credits to unlock
            exciting games and stand a chance to win exclusive prizes with every
            play.
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="w-full h-screen flex flex-col relative overflow-hidden bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900"
      style={{
        backgroundImage: 'url("/game_assets/blind_box/blind_bg2.png")',
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundBlendMode: "overlay",
      }}
    >
      {/* Background overlay for better text readability */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Game content */}
      <div className="relative z-10 flex flex-col h-full ">
        {/* Game Prize Instructions */}
        {widgetSettings && widgetSettings.iconDisplay === 'enabled' && (
          <GiftIcon
            top={widgetSettings?.verticalPosVal}
            offset={widgetSettings?.horizontalPosVal}
            side={widgetSettings.position}
            bgColor={widgetSettings.iconBg}
            iconColor={widgetSettings.iconColor}
            onClick={() => setShowInstructions(!showInstructions)}
          />
        )}

        {/* Header Instructions */}
        <div className="flex-shrink-0 text-center py-4 px-4 ">
          <h1 className="!text-2xl md:!text-3xl !font-bold text-white !mb-2">
            Treasure Box Game
          </h1>
          {gamePhase === "initial" && (
            <p className="!text-lg text-white">
              You have{" "}
              <span className="!font-bold text-white">{remainingChances}</span>{" "}
              chances. Select a box to start!
            </p>
          )}
          {gamePhase === "prizeRevealed" && (
            <p className="!text-lg text-white">
              Chances left:{" "}
              <span className="!font-bold text-white">{remainingChances}</span>
            </p>
          )}
        </div>

        {/* Main Game Area */}
        <div className="flex-1 flex items-center justify-center px-4 relative">
          {/* Prize Display - Positioned behind the boxes, shown during animation */}
          {currentPrize &&
            (gamePhase === "boxSelected" || gamePhase === "prizeRevealed") && (
              <div
                ref={prizeRef}
                className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 
                         opacity-0 scale-75 z-5 p-4 rounded-lg border-2 shadow-lg"
                style={{
                  marginTop: "80px", // Position it below where the box will lift
                }}
              >
                {currentPrize && (
                  <div className="text-center">
                    <div className="text-xl font-bold">
                      {PRIZE_DETAILS[currentPrize.id]?.name}
                    </div>
                    <div className="text-sm text-gray-600">
                      {PRIZE_DETAILS[currentPrize.id]?.description}
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Treasure Boxes Container */}
          <div
            ref={boxContainerRef}
            className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12"
          >
            {[0, 1, 2].map((index) => (
              <TreasureBox
                key={index}
                index={index}
                isSelected={selectedBoxIndex === index}
                onClick={handleBoxClick}
                disabled={isAnimating || gamePhase !== "initial"}
                boxRef={(el) => (boxRefs.current[index] = el)}
              />
            ))}
          </div>

          {/* Prize Results - Shown after animation completes */}
          {gamePhase === "prizeRevealed" && currentPrize && (
            <div className="absolute bottom-10 left-1/2 transform -translate-x-1/2 text-center space-y-2">
              <div className="!text-3xl md:!text-4xl !font-bold">
                {PRIZE_DETAILS[currentPrize.id]?.name}
              </div>
              <div className="!text-lg text-white bg-black bg-opacity-50 px-4 py-2 rounded-lg">
                {PRIZE_DETAILS[currentPrize.id]?.description}
              </div>

              {/* Action Buttons */}
              <div className="pt-4">
                {remainingChances > 0 ? (
                  <button
                    onClick={handlePlayAgain}
                    className="bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-8 
                             rounded-lg transition-colors duration-200 shadow-lg
                             flex items-center justify-center gap-2 mx-auto cursor-pointer"
                  >
                    <RotateCcw size={20} />
                    Play Again ({remainingChances} left)
                  </button>
                ) : (
                  <button
                    onClick={() => setShowGameOverModal(true)}
                    className="bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-8 
                             rounded-lg transition-colors duration-200 shadow-lg
                             flex items-center justify-center gap-2 mx-auto cursor-pointer"
                  >
                    <X size={20} />
                    Close Game (0 left)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Loading indicator during animations */}
        {isAnimating && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-30 z-30">
            <div className="bg-white rounded-lg p-4 shadow-lg">
              <div className="text-lg font-bold text-gray-800">
                Let's see what you got....
              </div>
            </div>
          </div>
        )}
      </div>

      {showInstructions && <InstructionModal/>}

      {/* Game Over Modal */}
      <GameOverModal
        isOpen={showGameOverModal}
        onClose={handleModalClose}
        onPlayAgain={handleModalPlayAgain}
      />
    </div>
  );
}
