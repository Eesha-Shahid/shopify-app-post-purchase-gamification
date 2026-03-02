import React, { useState } from "react";
import { useScratchGame } from "./ScratchGameContext";
import { XIcon } from "lucide-react";
import ScratchCard from "./ScratchCard";
import ScratchPrizeReveal from "./ScratchPrizeReveal";
import { GameCheckpoint, Loader, ScratchCardIcon } from "@src/components";
import { useGameStore } from "@src/stores/useGameStore";

const ScratchGame: React.FC = () => {
  const { gameState, isScratchedEnough, startNewGame, prizes } =
    useScratchGame();

  const widgetSettings = useGameStore((s) => s.widgetSettings);
  const gameSession = useGameStore((s) => s.gameSession);
  const remainingCredit = useGameStore((s) => s.remainingCredit);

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
                    "/game_assets/scratch/gift_box3.png"
                  }
                  alt={prize.name}
                  className="w-16 h-16 object-contain"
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
              <span className="!font-bold !text-2xl">{remainingCredit}</span>{" "}
              game {(remainingCredit ?? 0 > 1) ? "credits" : "credit"}. Scratch
              the card and win your prize.
            </p>
          </div>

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
                        disabled={remainingCredit === 0}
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
                    sm:max-w-[360px]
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
          </div>
        </div>
      </div>
      {/* Footer */}
      <footer className="absolute bottom-3 w-full py-4 flex justify-center">
        <div className="flex items-center justify-center gap-2">
          <span className="text-white text-sm font-normal">Powered by</span>
          <img
            src="/logos/logo-white.png"
            alt="ShopXR Logo"
            className="h-[20px] object-contain"
          />
        </div>
      </footer>
    </div>
  );
};

export default ScratchGame;
