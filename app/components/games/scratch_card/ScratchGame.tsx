import React, { useState } from "react";
import { useScratchGame } from "./ScratchGameContext";
import { XIcon } from "lucide-react";
import ScratchCard from "./ScratchCard";
import ScratchPrizeReveal from "./ScratchPrizeReveal";
import { IPrize } from "app/definitions/types";
import ScratchCardIcon from "./ScratchCardIcon";
import { getFileUrl } from "app/utils/file";
import { getGameHeader } from "app/utils/game";

const ScratchGame: React.FC = () => {
  const {
    remainingChances,
    gameState,
    isScratchedEnough,
    startNewGame,
    prizes,
    widgetSettings,
  } = useScratchGame();

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-black/40 flex items-center justify-center p-3 z-100">
      <div className="bg-[#232323] text-white p-10 rounded-3xl max-w-sm w-full flex flex-col gap-3 max-h-[90vh] overflow-y-auto">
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
            {prizes.map((prize: IPrize, index: number) => {
              if (prize.type === 4) return null;

              return (
                <div key={index} className="flex items-center gap-2">
                  <img
                    src={
                      getFileUrl(prize.imageFile) ??
                      "/game_assets/scratch/gift_box3.png"
                    }
                    alt={prize.name}
                    className="w-14 h-14 object-contain"
                  />
                  <p className="text-md">{prize.name}</p>
                </div>
              );
            })}
          </div>

          {/* Bottom text */}
          <div className="flex flex-col gap-3 pt-4 text-left">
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

  const StartGameModal = () => (
    <div className="absolute inset-0 bg-black/40 flex items-center justify-center p-3 z-100">
      <div
        className="rounded-xl p-8 shadow-lg text-center mx-4"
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
        <h2 className="text-2xl! font-bold! text-white mb-4!">
          Ready to Play?
        </h2>
        <p className="text-gray-100 mb-6!">
          Click the button below to get your scratch card!
        </p>
        <button
          onClick={startNewGame}
          disabled={remainingChances === 0}
          // className="bg-red-500 hover:bg-red-600 disabled:bg-gray-400 text-white py-3 px-8 rounded-lg !font-medium transition-colors cursor-pointer"
          className="w-full md:w-auto text-white py-2! px-18 rounded-4xl! font-semibold! transition-transform hover:scale-105 active:scale-95 disabled:bg-gray-600 disabled:cursor-not-allowed cursor-pointer shadow-md"
          style={{
            backgroundImage:
              "linear-gradient(111.55deg, #FF0BFF 8.04%, #6853FF 50.47%, #6EFFFF 88.27%)",
          }}
        >
          Get Scratch Card
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="relative h-full flex flex-col"
      style={{
        background:
          isScratchedEnough || gameState == "revealed" || gameState === "ready"
            ? "rgba(0,0,0,0.5)"
            : "transparent",
        borderRadius: "0.5rem",
        minHeight: "800px",
        minWidth: "360px",
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "url('/game_assets/scratch/scratch_bg.webp')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          filter: "blur(2px)",
        }}
      />

      {/* Header */}
      <div className="text-center mb-8 px-5 pt-8 rounded-lg z-10">
        <h1 className="text-2xl! lg:text-4xl! font-bold! text-gray-100 mb-2! flex items-center justify-center gap-3">
          Scratch & Win
        </h1>
        <p className="text-gray-100 text-lg! font-medium! shadow-2xl">
          {getGameHeader(remainingChances ?? 0)}
        </p>
      </div>

      {showInstructions && <InstructionModal />}
      {gameState === "ready" && <StartGameModal />}

      <div className="relative flex-1 min-h-0 flex flex-col w-full items-center justify-start z-50">
        <div className="max-w-2xl mx-auto">
          {/* Game Area */}
          <div className="text-center">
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
                        sm:text-3xl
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
          </div>
        </div>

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
      </div>

      {/* Footer */}
      <footer className="absolute bottom-3 w-full py-4 flex justify-center">
        <div className="flex items-center justify-center">
          <span className="text-white text-sm font-normal">Powered by</span>
          <img
            src="/assets/logos/shopxr white logo - ecommerce post checkout purchase gamification software solution for shopify wordpress woocommerce.png"
            alt="ShopXR Logo"
            className="h-[20px] object-contain"
          />
        </div>
      </footer>
      {/* Prize Reveal Modal */}
      <ScratchPrizeReveal />
    </div>
  );
};

export default ScratchGame;
