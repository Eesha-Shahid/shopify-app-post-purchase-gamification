import React, { useEffect, useRef, useState } from "react";
import { useGameContext } from "./GameContext";
import { useTreasureLogic } from "./TreasureBoxLogic";
import { gsap } from "gsap";
import { useGameStore } from "@src/stores/useGameStore";
import { GameCheckpoint, TreasureBoxIcon, Loader } from "@src/components";
import type { ICouponPrize } from "@src/types";
import { XIcon } from "lucide-react";

const TreasureBoxGame = () => {
  const prizes = useGameStore((s) => s.prizes);
  const playCount = useGameStore((s) => s.playCount);
  const gameSession = useGameStore((s) => s.gameSession);

  const endGameSession = useGameStore((s) => s.endGameSession);
  const startGameSession = useGameStore((s) => s.startGameSession);
  const addPrizeWon = useGameStore((s) => s.addPrizeWon);
  const widgetSettings = useGameStore((s) => s.widgetSettings);

  const { state, dispatch } = useGameContext();
  const { generatePrize, getPrizeInfo } = useTreasureLogic(prizes, playCount!);

  //* Refs for GSAP animations
  const boxesContainerRef = useRef<HTMLDivElement | null>(null);
  const selectedBoxRef = useRef<HTMLDivElement | null>(null);
  const prizeResultRef = useRef<HTMLDivElement | null>(null);
  const buttonsRef = useRef<HTMLDivElement | null>(null);

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  //* GSAP Animation Effects
  useEffect(() => {
    if (state.gamePhase === "initial" && boxesContainerRef.current) {
      // Animate boxes appearing when game starts/restarts
      const boxes = boxesContainerRef.current.querySelectorAll(".treasure-box");
      gsap.fromTo(
        boxes,
        {
          scale: 0,
          rotation: 180,
          opacity: 0,
        },
        {
          scale: 1,
          rotation: 0,
          opacity: 1,
          duration: 0.6,
          ease: "power2.out",
        },
      );
    }
  }, [state.gamePhase]);

  useEffect(() => {
    if (state.gamePhase === "boxSelected") {
      // Hide other boxes first
      const boxes =
        boxesContainerRef.current?.querySelectorAll(".treasure-box");
      if (boxes) {
        gsap.to(boxes, {
          scale: 0,
          opacity: 0,
          duration: 0.3,
          ease: "power2.in",
        });
      }

      // Animate selected box appearing magically from scale 0
      if (selectedBoxRef.current) {
        gsap.fromTo(
          selectedBoxRef.current,
          {
            scale: 0,
            rotation: 360,
            opacity: 0,
            y: -100,
          },
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            y: 0,
            duration: 1.2,
            ease: "elastic.out(1, 0.3)",
            delay: 0.4,
          },
        );
      }

      // Animate prize result text
      if (prizeResultRef.current) {
        gsap.fromTo(
          prizeResultRef.current,
          {
            scale: 0,
            opacity: 0,
            y: 50,
          },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: "back.out(1.7)",
            delay: 1.0,
          },
        );
      }

      // Animate buttons
      if (buttonsRef.current) {
        gsap.fromTo(
          buttonsRef.current,
          {
            scale: 0,
            opacity: 0,
            y: 30,
          },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: "back.out(1.7)",
            delay: 1.4,
          },
        );
      }
    }
  }, [state.gamePhase, state.selectedBox]);

  //* Handle box click - generates random prize and updates state
  const handleBoxClick = async (boxIndex: number): Promise<void> => {
    if (state.gamePhase !== "initial") return;

    const prize = generatePrize();

    // Add click animation before state change
    const clickedBox = boxesContainerRef.current?.children[
      boxIndex
    ] as HTMLElement;
    if (clickedBox) {
      gsap.to(clickedBox, {
        scale: 1.2,
        duration: 0.1,

        yoyo: true,
        repeat: 1,
        ease: "power2.inOut",
        onComplete: () => {
          dispatch({ type: "SELECT_BOX", boxIndex, result: prize });
        },
      });
    } else {
      dispatch({ type: "SELECT_BOX", boxIndex, result: prize });
    }
    await addPrizeWon(prize.id);
  };

  //* Handle play again - reduces chances and resets to initial state
  const handlePlayAgain = async (): Promise<void> => {
    dispatch({ type: "PLAY_AGAIN" });
  };

  //* Handle close game - shows game over modal
  const handleCloseGame = async () => {
    dispatch({ type: "CLOSE_GAME" });
  };

  //* Handle restart from modal
  const handleRestartGame = async () => {
    await endGameSession();
    dispatch({ type: "RESTART_GAME" });
  };

  //* Handle start from modal
  const handleStartGame = async () => {
    await startGameSession();
    dispatch({ type: "START_GAME" });
  };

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

  //* Handle box hover animations
  const handleBoxMouseEnter = (e: React.MouseEvent<HTMLDivElement>): void => {
    gsap.to(e.currentTarget, {
      scale: 1.2,
      // rotation: 2,
      duration: 0.3,
      ease: "power2.out",
    });
  };

  const handleBoxMouseLeave = (e: React.MouseEvent<HTMLDivElement>): void => {
    gsap.to(e.currentTarget, {
      scale: 1,
      rotation: 0,
      duration: 0.3,
      ease: "power2.out",
    });
  };

  if (gameSession.status === "loading") {
    return <Loader />;
  }

  const showInstructionModal = () => {
    if (!showInstructions) return null;

    return (
      <div className="absolute inset-0 bg-white/40 flex items-center justify-center p-4 z-10">
        <div className="bg-[#101010] text-white p-10 rounded-4xl max-w-lg w-full min-h-[600px] flex flex-col gap-6">
          {/* Header */}
          <div className="flex justify-between items-center">
            <p className="text-2xl font-bold">Prizes You Can Win</p>
            <XIcon
              className="cursor-pointer"
              onClick={() => setShowInstructions(false)}
            />
          </div>

          {/* Prize list */}
          <div className="flex flex-col gap-4">
            {prizes.map((prize, index) => {
              const { text, imageUrl } = getPrizeInfo(prize);
              if (prize.type === 4) return null;

              return (
                <div key={index} className="flex items-center gap-3">
                  <img
                    src={imageUrl}
                    alt={text}
                    className="w-20 h-20 object-contain"
                  />
                  <p className="text-xl">{prize.name}</p>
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
              <strong>1 Game Credit</strong>. Use your Game Credits to unlock
              exciting games and stand a chance to win exclusive prizes with
              every play.
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div
        className="min-h-screen w-full flex flex-col items-center justify-between p-4 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url(/game_assets/treasure_box/box_bg.webp)",
        }}
      >
        <GameCheckpoint
          game={{
            name: "Treasure Box Game",
            detail:
              "Click on the treasure box to open it! You have 3 chances to find the treasure.",
            status: state.gameStart ? "started" : "idle",
            onStart: handleStartGame,
          }}
        />

        {/* Game Instructions */}
        <div className="text-center mb-8 bg-gray-600/40 px-5 py-2 rounded-lg">
          <h1 className="!text-2xl md:!text-4xl !font-bold text-white !mb-4 !drop-shadow-lg">
            Treasure Box Game
          </h1>
          <p className="!text-lg md:!text-xl text-white !drop-shadow-md">
            You have {state.chances - 1} chances. Select to start.
          </p>
        </div>

        {/* Game Prize Instructions */}
        {widgetSettings && widgetSettings.iconDisplay && (
          <TreasureBoxIcon
            top={widgetSettings?.verticalPosVal}
            offset={widgetSettings?.horizontalPosVal}
            side={widgetSettings.position}
            // bgColor={widgetSettings.iconBg}
            iconColor={widgetSettings.iconColor}
            onClick={() => setShowInstructions(!showInstructions)}
          />
        )}

        {/* Game Prize Info Modal */}
        {showInstructionModal()}

        {/* Game Area */}
        <div className="flex-1 flex items-center justify-center w-full max-w-4xl">
          {state.gamePhase === "initial" ? (
            // Initial state: Show 3 boxes
            <div
              ref={boxesContainerRef}
              className="flex flex-col md:flex-row gap-8 md:gap-16 items-center justify-center"
            >
              {[0, 1, 2].map((boxIndex) => (
                <div
                  key={boxIndex}
                  className="treasure-box cursor-pointer"
                  onClick={() => handleBoxClick(boxIndex)}
                  onMouseEnter={handleBoxMouseEnter}
                  onMouseLeave={handleBoxMouseLeave}
                >
                  <img
                    src="/game_assets/treasure_box/box_closed.webp"
                    alt={`Treasure Box ${boxIndex + 1}`}
                    className="w-32 h-32 md:w-48 md:h-48 lg:w-56 lg:h-56 object-contain drop-shadow-2xl"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center">
              <div ref={selectedBoxRef} className="mb-2">
                {state.selectedBox !== null &&
                  state.boxResults[state.selectedBox] && (
                    <img
                      src={
                        getPrizeInfo(state.boxResults[state.selectedBox]!)
                          .imageUrl
                      }
                      alt={
                        getPrizeInfo(state.boxResults[state.selectedBox]!).text
                      }
                      className="w-40 h-40 md:w-64 md:h-64 lg:w-80 lg:h-80 object-contain drop-shadow-2xl"
                    />
                  )}
              </div>

              {/* Prize Result Display */}
              <div ref={prizeResultRef} className="text-center my-8 space-y-6">
                {state.selectedBox !== null &&
                  state.boxResults[state.selectedBox] && (
                    <div className="flex flex-col gap-6">
                      <div className="relative">
                        <h2 className="!text-2xl md:!text-4xl lg:!text-5xl !font-black !mb-3 !drop-shadow-2xl animate-pulse">
                          <span className="bg-gradient-to-r from-yellow-300 via-yellow-100 to-yellow-300 bg-clip-text text-transparent">
                            {
                              getPrizeInfo(state.boxResults[state.selectedBox]!)
                                .text
                            }
                          </span>
                        </h2>

                        {/* Decorative sparkles */}
                        <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 flex gap-4">
                          <span className="text-yellow-300 text-2xl animate-bounce">
                            ✨
                          </span>
                          <span
                            className="text-yellow-300 text-2xl animate-bounce"
                            style={{ animationDelay: "0.2s" }}
                          >
                            ⭐
                          </span>
                          <span
                            className="text-yellow-300 text-2xl animate-bounce"
                            style={{ animationDelay: "0.4s" }}
                          >
                            ✨
                          </span>
                        </div>
                      </div>

                      {/* Coupon Code */}
                      {state.boxResults[state.selectedBox]!.type === 1 &&
                        (state.boxResults[state.selectedBox]! as ICouponPrize)
                          .discountCode && (
                          <div className="space-y-2">
                            <p className="text-yellow-200 text-sm md:text-base font-semibold">
                              Your Discount Code:
                            </p>
                            <div
                              className="inline-flex items-center justify-center bg-gray-50/30 text-black font-bold px-8 py-3 
                                    rounded-xl text-xl md:text-3xl tracking-wider shadow-lg cursor-pointer
                                    hover:scale-105 transition-transform duration-200"
                            >
                              {
                                (
                                  state.boxResults[
                                    state.selectedBox
                                  ]! as ICouponPrize
                                ).discountCode
                              }
                            </div>
                            <p className="text-yellow-200 text-xs opacity-70">
                              Click to copy
                            </p>
                          </div>
                        )}
                    </div>
                  )}
              </div>

              <div
                ref={buttonsRef}
                className="flex flex-col md:flex-row items-center justify-center gap-4 mt-6"
              >
                {/* Action Button */}
                <button
                  onClick={state.chances > 1 ? handlePlayAgain : handleCloseGame}
                  onMouseEnter={handleButtonMouseEnter}
                  onMouseLeave={handleButtonMouseLeave}
                  className="
                    flex items-center justify-center
                    h-12 sm:h-14 md:h-16
                    px-6 sm:px-8 md:px-12
                    bg-yellow-600! hover:bg-yellow-500!
                    text-white
                    text-base sm:text-lg md:text-xl
                    font-bold
                    rounded-xl
                    border border-yellow-300
                    shadow-lg
                    cursor-pointer
                    transition-all duration-200
                    min-w-[180px] sm:min-w-[200px] md:min-w-[230px]
                    text-center
                  "
                >
                  {state.chances > 1 ? "Play Again" : "Close Game"}
                </button>
              </div>

            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="w-full py-4 flex justify-center">
          <div className="flex items-center justify-center gap-2">
            <span className="text-white text-xs md:text-base font-normal">
              Powered by
            </span>
            <img
              src="/logos/logo-white.png"
              alt="ShopXR Logo"
              className="h-4 md:h-6 object-contain"
            />
          </div>
        </footer>

        {/* Game Over Modal */}
        {state.showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div
              className="bg-white rounded-lg p-8 max-w-sm w-full text-center shadow-2xl transform"
              ref={(el) => {
                if (el && state.showModal) {
                  gsap.fromTo(
                    el,
                    {
                      scale: 0,
                      rotation: 180,
                      opacity: 0,
                    },
                    {
                      scale: 1,
                      rotation: 0,
                      opacity: 1,
                      duration: 0.6,
                      ease: "back.out(1.7)",
                    },
                  );
                }
              }}
            >
              <h2 className="!text-3xl !font-bold text-gray-800 !mb-4">
                Game Over!
              </h2>
              <p className="text-gray-600 !text-xl !mb-6">
                Thanks for playing! Would you like to start a new game?
              </p>
              <div className="space-y-3">
                <button
                  onClick={handleRestartGame}
                  className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-lg cursor-pointer"
                  onMouseEnter={handleButtonMouseEnter}
                  onMouseLeave={handleButtonMouseLeave}
                >
                  Play Again
                </button>
                <button
                  onClick={() => dispatch({ type: "CLOSE_MODAL" })}
                  className="w-full px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white font-bold rounded-lg shadow-lg cursor-pointer"
                  onMouseEnter={handleButtonMouseEnter}
                  onMouseLeave={handleButtonMouseLeave}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default TreasureBoxGame;