/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import React, { useEffect, useRef, useState } from "react";
import { useGameContext } from "./GameContext";
import { useTreasureLogic } from "./TreasureBoxLogic";
import { gsap } from "gsap";
import { TreasureBoxGameProps } from "./types";
import { Play, XIcon } from "lucide-react";
import { IPrize } from "app/definitions/types";
import TreasureBoxIcon from "./TreasureBoxIcon";
import { getFileUrl } from "app/utils/file";
import { getGameHeader } from "app/utils/game";
import { loadGoogleFont } from "app/utils/font";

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

const TreasureBoxGame: React.FC<TreasureBoxGameProps> = ({
  prizes,
  playCount,
  widgetSettings,
  gameVisuals,
}: TreasureBoxGameProps) => {
  const { state, dispatch } = useGameContext();
  const { generatePrize, getPrizeInfo } = useTreasureLogic(prizes, playCount);

  //* Refs for GSAP animations
  const boxesContainerRef = useRef<HTMLDivElement | null>(null);
  const selectedBoxRef = useRef<HTMLDivElement | null>(null);
  const prizeResultRef = useRef<HTMLDivElement | null>(null);
  const buttonsRef = useRef<HTMLDivElement | null>(null);

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  const desktopBg = gameVisuals?.backgroundImage
    ? getFileUrl(gameVisuals.backgroundImage)
    : "/game_assets/treasure_box/box_bg.webp";
  const mobileBg = gameVisuals?.backgroundImageMobile
    ? getFileUrl(gameVisuals.backgroundImageMobile)
    : null;
  const hasResponsiveBg = Boolean(desktopBg && mobileBg);

  const closedBoxImg = gameVisuals?.giftBoxClosedImage
    ? getFileUrl(gameVisuals.giftBoxClosedImage)
    : "/game_assets/treasure_box/box_closed.webp";
  const openBoxImg = gameVisuals?.giftBoxOpenImage
    ? getFileUrl(gameVisuals.giftBoxOpenImage)
    : "/game_assets/treasure_box/box_prize1.webp";

  const textFontStyle =
    gameVisuals?.textFont && gameVisuals.textFont !== "Default"
      ? { fontFamily: gameVisuals.textFont }
      : undefined;
  const buttonFontStyle =
    gameVisuals?.buttonTextFont && gameVisuals.buttonTextFont !== "Default"
      ? { fontFamily: gameVisuals.buttonTextFont }
      : undefined;
  const congratsColorStyle =
    gameVisuals?.congratsMessageColorEnabled && gameVisuals.congratsMessageColor
      ? {
          color: gameVisuals.congratsMessageColor,
          WebkitTextFillColor: gameVisuals.congratsMessageColor,
        }
      : undefined;
  const playAgainTextColorStyle =
    gameVisuals?.playAgainTextColorEnabled && gameVisuals.playAgainTextColor
      ? { color: gameVisuals.playAgainTextColor }
      : undefined;
  const playAgainButtonColorStyle =
    gameVisuals?.playAgainButtonColorEnabled && gameVisuals.playAgainButtonColor
      ? { backgroundColor: gameVisuals.playAgainButtonColor }
      : undefined;
  const playAgainBorderColorStyle =
    gameVisuals?.playAgainButtonBorderColorEnabled &&
    gameVisuals.playAgainButtonBorderColor
      ? { borderColor: gameVisuals.playAgainButtonBorderColor }
      : undefined;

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

  useEffect(() => {
    loadGoogleFont(gameVisuals?.textFont);
    loadGoogleFont(gameVisuals?.buttonTextFont);
  }, [gameVisuals?.textFont, gameVisuals?.buttonTextFont]);

  //* Handle box click - generates random prize and updates state
  const handleBoxClick = (boxIndex: number): void => {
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
  };

  //* Handle play again - reduces chances and resets to initial state
  const handlePlayAgain = (): void => {
    dispatch({ type: "PLAY_AGAIN" });
  };

  //* Handle start from modal
  const handleStartGame = (): void => {
    dispatch({ type: "INITIALIZE" });
  };

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-white/40 flex items-center justify-center p-6 z-[100]">
      <div className="bg-[#101010] text-white p-10 rounded-3xl max-w-sm w-full flex flex-col max-h-[85%]">
        <div className="flex justify-between items-center sticky mb-3">
          <p className="text-lg font-bold" style={textFontStyle}>
            Prizes You Can Win
          </p>
          <XIcon
            className="text-sm cursor-pointer"
            onClick={() => setShowInstructions(false)}
          />
        </div>
        <div className="overflow-y-auto py-4 flex-1 custom-scrollbar ...">
          <div className="flex flex-col gap-2 pr-2">
            {prizes.map((prize: IPrize, index: number) => {
              if (prize.type === 4) return null;
              return (
                <div key={index} className="flex items-center gap-2">
                  <img
                    src={
                      getFileUrl(prize.imageFile) ??
                      "/game_assets/treasure_box/box_prize1.webp"
                    }
                    alt={prize.name}
                    className="w-18 h-18 object-contain"
                  />
                  <p className="text-md" style={textFontStyle}>
                    {prize.name}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-3 pt-4">
            <span className="text-md font-bold" style={textFontStyle}>
              The more you shop, the more chances you get to win!
            </span>
            <span className="text-md" style={textFontStyle}>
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

  //* Start game modal component
  const StartGameModal: React.FC = () => {
    return (
      <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-3 z-100">
        <div className="bg-white rounded-xl p-8 shadow-2xl max-w-md w-full mx-4">
          <div className="text-center">
            <h1
              className="text-3xl! font-bold! text-gray-700 mb-4!"
              style={textFontStyle}
            >
              Treasure Box Game
            </h1>
            <p className="text-gray-600 mb-6! text-lg!" style={textFontStyle}>
              Click on the treasure box to open it and win amazing prizes. You
              have 3 game credits.
            </p>
            <button
              onClick={handleStartGame}
              style={buttonFontStyle}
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

  const PrizeDisplay = () => (
    <div className="flex flex-col items-center justify-center">
      <div ref={selectedBoxRef} className="mb-0 md:mb-8">
        {state.selectedBox !== null && state.boxResults[state.selectedBox] && (
          <img
            src={openBoxImg}
            alt={getPrizeInfo(state.boxResults[state.selectedBox]!).text}
            className="w-40 h-40 md:w-52 md:h-52 lg:w-56 lg:h-56 object-contain drop-shadow-2xl"
          />
        )}
      </div>

      <div ref={prizeResultRef} className="text-center my-8 space-y-6 px-4">
        {state.selectedBox !== null && state.boxResults[state.selectedBox] && (
          <div className="flex flex-col gap-6">
            <div className="relative">
              <h2
                className="text-xl !font-black !mb-3 !drop-shadow-2xl animate-pulse"
                style={textFontStyle}
              >
                <span
                  className={
                    congratsColorStyle
                      ? undefined
                      : "bg-gradient-to-r from-yellow-300 via-yellow-100 to-yellow-300 bg-clip-text text-transparent"
                  }
                  style={congratsColorStyle}
                >
                  {getPrizeInfo(state.boxResults[state.selectedBox]!).text}
                </span>
              </h2>
            </div>
          </div>
        )}
      </div>

      {state.chances >= 1 && (
        <div
          ref={buttonsRef}
          className="space-y-4"
          onClick={handlePlayAgain}
          onMouseEnter={handleButtonMouseEnter}
          onMouseLeave={handleButtonMouseLeave}
        >
          <button
            className={`flex items-center justify-center px-8 py-3 ${
              playAgainButtonColorStyle
                ? ""
                : "bg-yellow-600! hover:bg-yellow-500!"
            } text-white font-bold rounded-lg border border-yellow-300 shadow-lg cursor-pointer transition-all duration-200 text-center`}
            style={{
              ...buttonFontStyle,
              ...playAgainTextColorStyle,
              ...playAgainButtonColorStyle,
              ...playAgainBorderColorStyle,
            }}
          >
            Play Again
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div
      className="relative w-full flex flex-col items-center justify-center bg-cover bg-center bg-no-repeat"
      style={
        hasResponsiveBg ? undefined : { backgroundImage: `url(${desktopBg})` }
      }
      id="treasure-box-game-root"
    >
      {hasResponsiveBg && (
        <style>
          {`
            #treasure-box-game-root { background-image: url(${desktopBg}); }
            @media (max-width: 767px) {
              #treasure-box-game-root { background-image: url(${mobileBg}); }
            }
          `}
        </style>
      )}

      <div className="text-center mb-8 px-5 mt-6 rounded-lg">
        <h1
          className="sm:text-xl! md:text-2xl! lg:text-3xl! font-bold! text-white mb-4! drop-shadow-lg!"
          style={textFontStyle}
        >
          Treasure Box Game
        </h1>
        <p
          className="sm:text-lg! md:text-xl! text-white drop-shadow-md!"
          style={textFontStyle}
        >
          {getGameHeader(state.chances ?? 0)}
        </p>
      </div>

      {!state.initialized && <StartGameModal />}
      {showInstructions && <InstructionModal />}

      <div className="relative flex-1 min-h-0 flex flex-col w-full items-center justify-center">
        {widgetSettings && widgetSettings.iconDisplay === "enabled" && (
          <TreasureBoxIcon
            top={widgetSettings?.verticalPosVal}
            offset={widgetSettings?.horizontalPosVal}
            side={widgetSettings.position}
            bgColor={widgetSettings.iconBg}
            iconColor={widgetSettings.iconColor}
            onClick={() => setShowInstructions(!showInstructions)}
          />
        )}

        <div className="flex-1 flex items-center justify-center w-full max-w-4xl">
          {state.gamePhase === "initial" ? (
            <div
              ref={boxesContainerRef}
              className="flex flex-col gap-8 md:gap-16 items-center justify-center"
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
                    src={closedBoxImg}
                    alt={`Treasure Box ${boxIndex + 1}`}
                    className="sm:w-20 sm:h-20 md:w-28 md:h-28 w-32 h-32 object-contain drop-shadow-2xl"
                  />
                </div>
              ))}
            </div>
          ) : (
            <PrizeDisplay />
          )}
        </div>

        <footer className="w-full py-4 flex justify-center">
          <div className="flex items-center justify-center gap-1.5">
            <span
              style={textFontStyle}
              className="text-white text-sm font-normal"
            >
              Powered by
            </span>
            <img
              src="/assets/logos/shopxr white logo - ecommerce post checkout purchase gamification software solution for shopify wordpress woocommerce.png"
              alt="ShopXR Logo"
              className="h-[20px] object-contain"
            />
          </div>
        </footer>
      </div>
    </div>
  );
};

export default TreasureBoxGame;
