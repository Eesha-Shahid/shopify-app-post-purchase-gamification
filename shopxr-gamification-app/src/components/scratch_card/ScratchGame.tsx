import React, { useState } from "react";
import { useScratchGame } from "./ScratchGameContext";
import { Frown, Loader, RotateCcw, XIcon } from "lucide-react";
import ScratchCard from "./ScratchCard";
import ScratchPrizeReveal from "./ScratchPrizeReveal";
import { GameCheckpoint, ScratchCardIcon } from "@src/components";
import { useGameStore } from "@src/stores/useGameStore";

const ScratchGame: React.FC = () => {
  const {
    remainingChances,
    gameState,
    isScratchedEnough,
    startNewGame,
    resetGame,
    // soundEnabled,
    // toggleSound,
    prizes,
  } = useScratchGame();

  const widgetSettings = useGameStore((s) => s.widgetSettings);
  const gameSession = useGameStore((s) => s.gameSession);
  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  if (gameSession.status === "loading") {
    return <Loader />;
  }

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-black/70 flex items-center justify-center p-4 z-100">
      <div className="bg-[#232323] text-white p-10 rounded-4xl max-w-lg w-full min-h-[600px] flex flex-col gap-6">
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
            if (prize.type === 4) return null;

            return (
              <div key={index} className="flex items-center gap-3">
                <img
                  src={
                    (prize.imageFile?.url as string) ??
                    "/game_assets/treasure_box/box_prize1.png"
                  }
                  alt={prize.name}
                  className="w-20 h-20 object-contain"
                />
                <p className="text-xl">{prize.name}</p>
              </div>
            );
          })}
        </div>

        {/* Bottom text */}
        <div className="mt-auto flex flex-col gap-3 text-left">
          <span className="text-lg font-bold">
            The more you shop, the more chances you get to win!
          </span>
          <span className="text-lg">
            For every <strong>$100 spent</strong>, you’ll earn{" "}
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
      style={{
        background:
          isScratchedEnough || gameState == "revealed"
            ? "rgba(0,0,0,0.5)"
            : "transparent",
        borderRadius: "0.5rem",
        height: "100%",
      }}
    >
      <div
        className="min-h-screen bg-gradient-to-br from-blue-200 to-purple-600 p-4"
        style={{
          backgroundImage: "none",
          position: "relative",
        }}
      >
        {/* Pseudo-element for blurred background */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: "url('/game_assets/scratch/scratch_bg.webp')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            filter: "blur(2px)", // Apply blur to background image
            zIndex: "-1", // Ensure it stays behind content
          }}
        ></div>
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8 bg-gray-600/40 px-5 py-2 rounded-lg">
            <h1 className="!text-4xl !font-bold text-gray-100 !mb-2 flex items-center justify-center gap-3">
              Scratch & Win
            </h1>
            <p className="text-gray-100 !text-xl !font-medium shadow-2xl">
              You have{" "}
              <span className="!font-bold !text-2xl">{remainingChances}</span>{" "}
              chances. Scratch the card to reveal your prize!
            </p>
          </div>

          {/* Game Stats */}
          {/* <div className="flex justify-between items-center mb-8 bg-white rounded-lg p-4 shadow-md">
              <div className="flex items-center gap-2">
                <Heart className="text-red-500" />
                <span className="font-medium">Chances: {remainingChances}</span>
              </div>
              <div className="flex items-center gap-4">
                <button
                  onClick={toggleSound}
                  className="text-gray-500 hover:text-gray-700 flex items-center gap-1 transition-colors cursor-pointer"
                  title={soundEnabled ? "Disable Sound" : "Enable Sound"}
                >
                  {soundEnabled ? (
                    <Volume2 className="w-5 h-5" />
                  ) : (
                    <VolumeX className="w-5 h-5" />
                  )}
                </button>
                <button
                  onClick={resetGame}
                  className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Game
                </button>
              </div>
            </div> */}

          {/* Game Area */}
          <div className="text-center">
            <GameCheckpoint
              startModal={{
                visible: gameState === "ready",
                render: (
                  <div className="space-y-6">
                    <div
                      className="rounded-xl p-8 shadow-lg text-center"
                      style={{
                        background:
                          "linear-gradient(#232323, #232323) padding-box, linear-gradient(180deg, #FF0BFF 0%, #6859FF 47.12%, #6EFFFF 100%) border-box",
                        border: "2px solid transparent",
                      }}
                    >
                      {/* <Gift className="w-16 h-16 text-red-500 mx-auto mb-4" /> */}
                      <img
                        src="/game_assets/scratch/gift_box2.webp"
                        alt="Gift Box"
                        className="w-28 h-28 md:w-36 md:h-36 mx-auto mb-4 object-contain"
                      />
                      <h2 className="!text-2xl !font-bold text-white !mb-4">
                        Ready to Play?
                      </h2>
                      <p className="text-gray-100 !mb-6">
                        Click the button below to get your scratch card!
                      </p>
                      <button
                        onClick={startNewGame}
                        disabled={remainingChances === 0}
                        // className="!bg-red-500 hover:bg-red-900 disabled:bg-gray-400 text-white py-3 px-8 rounded-lg !font-medium transition-colors cursor-pointer"
                        className="w-full md:w-auto text-white !py-2 !px-20 !rounded-4xl !font-semibold transition-transform hover:scale-105 active:scale-95 disabled:bg-gray-600 disabled:cursor-not-allowed cursor-pointer shadow-md"
                        style={{
                          backgroundImage:
                            "linear-gradient(111.55deg, #FF0BFF 8.04%, #6853FF 50.47%, #6EFFFF 88.27%)",
                        }}
                      >
                        Get Scratch Card
                      </button>
                    </div>
                  </div>
                ),
              }}
            />

            {gameState === "scratching" && (
              <div className="flex justify-center">
                <div
                  className="
                    relative
                    w-[70vw] 
                    max-w-[320px]
                    sm:w-[75vw]
                    sm:max-w-[380px]
                    md:max-w-[480px]
                    lg:max-w-[550px]
                    aspect-[3/5]
                    rounded-xl
                    bg-center bg-contain bg-no-repeat
                    flex flex-col items-center justify-center text-center
                    p-4 sm:p-6
                  "
                  style={{
                    backgroundImage:
                      "url('/game_assets/scratch/scratch_card.png')",
                  }}
                >
                  {/* Content */}
                  <div className="relative z-10 flex flex-col items-center gap-4">
                    <span
                      className="
                        font-bold
                        pb-2
                        text-xl
                        sm:text-2xl
                        md:text-4xl
                        lg:text-5xl
                        bg-gradient-to-r
                        from-[#FF0BFF]
                        via-[#8725FF]
                        to-[#69FFFF]
                        bg-clip-text
                        text-transparent
                      "
                    >
                      Scratch & Win!
                    </span>

                    <ScratchCard />
                  </div>
                </div>
              </div>
            )}

            {gameState === "revealed" && <ScratchPrizeReveal />}

            {/* Game Prize Instructions */}
            {widgetSettings && widgetSettings.iconDisplay && (
              <ScratchCardIcon
                top={widgetSettings?.verticalPosVal}
                offset={widgetSettings?.horizontalPosVal}
                side={widgetSettings.position}
                // bgColor={widgetSettings.iconBg}
                iconColor={widgetSettings.iconColor}
                onClick={() => setShowInstructions(!showInstructions)}
              />
            )}

            {showInstructions && <InstructionModal />}

            {remainingChances === 0 && gameState === "ready" && (
              <div className="bg-white rounded-xl p-8 shadow-lg">
                <Frown className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-gray-800 mb-4">
                  Game Over
                </h2>
                <p className="text-gray-600 mb-6">
                  You've used all your chances. Reset to play again!
                </p>
                <button
                  onClick={resetGame}
                  className="bg-green-500 hover:bg-green-600 text-white py-3 px-8 rounded-lg font-medium transition-colors flex items-center gap-2 mx-auto cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
                  Start Over
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Footer */}
      <footer className="absolute bottom-3 w-full py-4 flex justify-center">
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
    </div>
  );
};

export default ScratchGame;
