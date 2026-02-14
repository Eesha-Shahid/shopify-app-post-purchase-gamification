import React, { useState } from "react";
import { useScratchGame } from "./ScratchGameContext";
import {
  Frown,
  Gift,
  Heart,
  RotateCcw,
  Volume2,
  VolumeX,
  XIcon,
} from "lucide-react";
import ScratchCard from "./ScratchCard";
import ScratchPrizeReveal from "./ScratchPrizeReveal";
import { IPrize } from "app/definitions/types";
import ScratchCardIcon from "./ScratchCardIcon";

const ScratchGame: React.FC = () => {
  const {
    remainingChances,
    gameState,
    isScratchedEnough,
    startNewGame,
    resetGame,
    soundEnabled,
    toggleSound,
    prizes,
    widgetSettings,
  } = useScratchGame();

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  const InstructionModal = () => (
    <div className="absolute inset-0 top-[50%] flex items-center justify-center p-3 z-100">
      <div className="bg-[#232323] text-white p-10 rounded-3xl max-w-sm w-full min-h-[500px] flex flex-col gap-6">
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
        <div className="mt-auto flex flex-col gap-3 text-left">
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
        className="min-h-screen p-4"
        style={{
          backgroundImage: "none",
          position: "relative",
        }}
      >
        {/* Pseudo-element for blurred background */}
        <div className="absolute inset-0 z-0">
          <img
            src="/game_assets/scratch/scratch_bg.webp"
            alt="bg"
            className="w-full h-full object-cover blur-md"
          />
        </div>
        <div className="relative z-10">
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

            {/* Game Area */}
            <div className="text-center">
              {gameState === "ready" && (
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
                      // className="bg-red-500 hover:bg-red-600 disabled:bg-gray-400 text-white py-3 px-8 rounded-lg !font-medium transition-colors cursor-pointer"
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
              )}

              {(gameState === "scratching" || gameState === "revealed") && (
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

              {/* Game Prize Instructions */}
              {widgetSettings && widgetSettings.iconDisplay === "enabled" && (
                <ScratchCardIcon
                  top={widgetSettings?.verticalPosVal}
                  offset={widgetSettings?.horizontalPosVal}
                  side={widgetSettings.position}
                  bgColor={widgetSettings.iconBg}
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
      </div>
      {/* Prize Reveal Modal */}
      <ScratchPrizeReveal />
    </div>
  );
};

export default ScratchGame;
