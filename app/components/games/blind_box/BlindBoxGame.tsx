/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState, useRef, useEffect } from "react";
import { gsap } from "gsap";
import { useBlindBox } from "./BlindBoxContext";
import { XIcon, Loader, Play } from "lucide-react";
import { TreasureBoxProps } from "./types";
import { IGameVisuals, IPrize } from "app/definitions/types";
import BlindBoxIcon from "./BlindBoxIcon";
import { getFileUrl } from "app/utils/file";
import { getGameHeader } from "app/utils/game";
import { loadGoogleFont } from "app/utils/font";

function TreasureBox({
  index,
  isSelected,
  onClick,
  disabled,
  boxRef,
  closedBoxImg,
}: TreasureBoxProps): JSX.Element {
  const tiltDirection = index % 2 === 0 ? "hover:-rotate-8" : "hover:rotate-8";
  return (
    <div
      ref={boxRef}
      className={`cursor-pointer transition-transform duration-200 hover:scale-135 ${tiltDirection}
                 ${disabled ? "cursor-not-allowed opacity-50" : ""}
                 ${isSelected ? "z-20" : "z-10"}`}
      onClick={() => !disabled && onClick(index)}
    >
      <img
        src={closedBoxImg}
        alt={`Treasure Box ${index + 1}`}
        className="w-24 h-24 md:w-32 md:h-32 object-contain drop-shadow-lg"
        draggable={false}
      />
    </div>
  );
}

// Main game component with integrated animation logic
export default function BlindBoxGame({
  gameVisuals,
}: {
  gameVisuals?: IGameVisuals;
}): JSX.Element {
  const {
    remainingChances,
    prizes,
    widgetSettings,
    gamePhase,
    selectedBoxIndex,
    currentPrize,
    isAnimating,
    selectBox,
    revealPrize,
    playAgain,
    startGame,
    initialized,
    setAnimating,
    PRIZE_DETAILS,
  } = useBlindBox();

  const desktopBg = gameVisuals?.backgroundImage
    ? getFileUrl(gameVisuals.backgroundImage)
    : "/game_assets/blind_box/blind_bg.webp";
  const mobileBg = gameVisuals?.backgroundImageMobile
    ? getFileUrl(gameVisuals.backgroundImageMobile)
    : null;
  const hasResponsiveBg = Boolean(desktopBg && mobileBg);

  const closedBoxImg = gameVisuals?.giftBoxClosedImage
    ? getFileUrl(gameVisuals.giftBoxClosedImage)
    : "/game_assets/blind_box/blind_box2.webp";

  // Only treat this as "customized" if the merchant actually set something —
  // this determines whether we swap in a static image (and hide the animated
  // box underneath it) or leave the original box-zoom animation untouched.
  const hasCustomGiftBoxImages = Boolean(
    gameVisuals?.giftBoxOpenImage || gameVisuals?.giftBoxClosedImage,
  );

  const openBoxImg = gameVisuals?.giftBoxOpenImage
    ? getFileUrl(gameVisuals.giftBoxOpenImage)
    : hasCustomGiftBoxImages
      ? "/game_assets/blind_box/mystery_box.png"
      : null;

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
          scale: 1.5,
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
        scale: 1.2,
        duration: 1,
        ease: "power2.inOut",
        position: "absolute",
        left: "50%",
        top: "40%",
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
      // Fires exactly when the timeline genuinely finishes — no more guessing
      // a fixed duration that can drift out of sync with the real animation.
      .call(() => {
        revealPrize();
      });
  };

  useEffect(() => {
    loadGoogleFont(gameVisuals?.textFont);
    loadGoogleFont(gameVisuals?.buttonTextFont);
  }, [gameVisuals?.textFont, gameVisuals?.buttonTextFont]);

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
    }
  };

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-black/70 flex items-center justify-center p-3 z-100">
      <div className="bg-white text-black p-10 rounded-3xl max-w-sm w-full flex flex-col gap-3 max-h-[85%] overflow-y-auto">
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
                      "/game_assets/blind_box/mystery_box.png"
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
          <div className="flex flex-col gap-3 shrink-0 mt-3">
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
              onClick={startGame}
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

  const PrizeDisplay = ({ prize }: { prize: IPrize }) => (
    <div
      className={`w-full z-50 absolute left-1/2 transform text-center space-y-2 px-2 ${
        openBoxImg
          ? "top-1/2 -translate-x-1/2 -translate-y-1/2"
          : "bottom-24 lg:bottom-20 -translate-x-1/2"
      }`}
    >
      {openBoxImg && (
        <img
          src={openBoxImg}
          alt="Prize revealed"
          className="w-42 h-42 mx-auto object-contain drop-shadow-xl mb-2"
        />
      )}
      <h2
        className="text-md! md:text-lg! lg:text-md! xl:text-lg! lg:text-xl! font-black! mb-8! drop-shadow-2xl! animate-pulse"
        style={textFontStyle}
      >
        <span
          className={
            congratsColorStyle
              ? undefined
              : "bg-gradient-to-r from-yellow-700 via-yellow-600 to-yellow-500 bg-clip-text text-transparent"
          }
          style={congratsColorStyle}
        >
          {PRIZE_DETAILS[prize.id]?.description}
        </span>
      </h2>
      {remainingChances > 0 && (
        <div className="flex flex-col md:flex-row items-center justify-center gap-4 mt-6">
          <button
            onClick={handlePlayAgain}
            className={`flex items-center justify-center h-12 md:h-14 px-8 ${
              playAgainButtonColorStyle
                ? ""
                : "bg-yellow-600! hover:bg-yellow-500!"
            } text-white text-md md:text-lg font-bold rounded-xl border ${
              playAgainBorderColorStyle ? "" : "border-yellow-300!"
            } shadow-lg cursor-pointer transition-all duration-200 min-w-[120px] md:min-w-[230px] text-center`}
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
      ref={containerRef}
      className="relative w-full h-full flex flex-col relative overflow-hidden bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900"
      style={{
        ...(hasResponsiveBg ? {} : { backgroundImage: `url("${desktopBg}")` }),
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundBlendMode: "overlay",
      }}
      id="blind-box-game-root"
    >
      {hasResponsiveBg && (
        <style>
          {`
            #blind-box-game-root { background-image: url("${desktopBg}"); }
            @media (max-width: 767px) {
              #blind-box-game-root { background-image: url("${mobileBg}"); }
            }
          `}
        </style>
      )}

      <div className="absolute inset-0 bg-black/10" />

      {showInstructions && <InstructionModal />}
      {!initialized && <StartGameModal />}

      <div className="relative z-10 flex flex-col h-full ">
        <div className="flex-shrink-0 text-center py-4">
          <div className="inline-block mx-auto px-6 py-3 rounded-lg">
            <h1
              className="text-2xl! md:text-4xl! font-bold text-white mb-2"
              style={textFontStyle}
            >
              Treasure Box Game
            </h1>
            {(gamePhase === "initial" || gamePhase === "prizeRevealed") && (
              <p className="text-lg text-white" style={textFontStyle}>
                {getGameHeader(remainingChances ?? 0)}
              </p>
            )}
          </div>
        </div>

        <div className="relative flex-1 min-h-[600px] flex flex-col w-full items-center justify-center">
          {widgetSettings && widgetSettings.iconDisplay === "enabled" && (
            <BlindBoxIcon
              top={widgetSettings?.verticalPosVal}
              offset={widgetSettings?.horizontalPosVal}
              side={widgetSettings.position}
              bgColor={widgetSettings.iconBg}
              iconColor={widgetSettings.iconColor}
              onClick={() => setShowInstructions(!showInstructions)}
            />
          )}

          <div className="w-full flex-1 flex items-center justify-center px-4 relative">
            {currentPrize &&
              (gamePhase === "boxSelected" ||
                gamePhase === "prizeRevealed") && (
                <div
                  ref={prizeRef}
                  className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 z-5 p-4 rounded-lg border-2 shadow-lg"
                  style={{ marginTop: "80px", opacity: 0, scale: 0.75 }}
                >
                  {currentPrize && (
                    <div className="text-center">
                      <div className="text-xl font-bold" style={textFontStyle}>
                        {PRIZE_DETAILS[currentPrize.id]?.name}
                      </div>
                      <div
                        className="text-sm text-gray-600"
                        style={textFontStyle}
                      >
                        {PRIZE_DETAILS[currentPrize.id]?.description}
                      </div>
                    </div>
                  )}
                </div>
              )}

            <div
              ref={boxContainerRef}
              className="flex flex-col items-center justify-center gap-8 md:gap-12"
              style={{
                display:
                  hasCustomGiftBoxImages && gamePhase === "prizeRevealed"
                    ? "none"
                    : "flex",
              }}
            >
              {[0, 1, 2].map((index) => (
                <TreasureBox
                  key={index}
                  index={index}
                  isSelected={selectedBoxIndex === index}
                  onClick={handleBoxClick}
                  disabled={
                    isAnimating ||
                    (gamePhase !== "initial" && gamePhase !== "prizeRevealed")
                  }
                  boxRef={(el) => (boxRefs.current[index] = el)}
                  closedBoxImg={closedBoxImg as string} // ← passed down explicitly now
                />
              ))}
            </div>

            {gamePhase === "prizeRevealed" && currentPrize && (
              <PrizeDisplay prize={currentPrize} />
            )}
          </div>

          <footer className="w-full py-4 flex justify-center">
            <div className="flex items-center justify-center gap-2">
              <span
                className="text-white text-sm font-normal"
                style={textFontStyle}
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

        {isAnimating && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-30 z-60">
            <Loader />
          </div>
        )}
      </div>
    </div>
  );
}
