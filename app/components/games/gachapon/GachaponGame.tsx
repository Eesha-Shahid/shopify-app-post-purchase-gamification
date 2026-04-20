/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from "react";
import { useGacha } from "./GachaponContext";
import { Play, XIcon } from "lucide-react";
import { getFileUrl } from "app/utils/file";
import { GiftIcon } from "app/components/settings";
import { getGameHeader } from "app/utils/game";

const GachaponGame = () => {
  const {
    chances,
    currentPrize,
    prizes,
    widgetSettings,
    PRIZE_DETAILS,
    gameState,
    setGameState,
    isMobile,
    spin,
    initialized,
    startGame,
    resetGame,
  } = useGacha();

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);
  
  const assetPath = "/game_assets/gachapon/";

  const imgPaths = {
    logo: "/assets/logos/logo-white.png",
    backgroundImage: `url(${assetPath}${isMobile ? "gachapon_mobile _bg.webp" : "gachapon_desktop_bg.webp"})`,
    bubble: `${assetPath}bubble_top.webp`,
    machine: `${assetPath}gachapon_machine.webp`,
    messageLever: `${assetPath}bubble_message_lever.webp`,
    lever: `${assetPath}lever.webp`,
    ball: {
      light: `${assetPath}light.webp`,
      green: `${assetPath}ball_green.webp`,
      red: `${assetPath}ball_red.webp`,
      purple: `${assetPath}ball_purple.webp`,
    },
    gachapon: {
      1: `${assetPath}gachapon1.webp`,
      2: `${assetPath}gachapon2.webp`
    }    
  }

  //* Start game modal component
  const StartGameModal: React.FC = () => {
    return (
      <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-3 z-100">
        <div className="bg-white rounded-xl p-8 shadow-2xl max-w-md w-full mx-4">
          <div className="text-center">
            <h1 className="text-3xl! font-bold! text-gray-700 mb-4!">
              Spin & Win
            </h1>
            <p className="text-gray-600 mb-6! text-lg!">
              Click on the lever to spin it and win amazing prizes. You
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

  const InstructionModal = () => (
    <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-3 z-100">
      <div className="bg-white text-black p-10 rounded-3xl max-w-sm w-full flex flex-col gap-3 max-h-[70vh]">
        {/* Header */}
        <div className="flex justify-between items-center">
          <p className="text-lg font-bold">Prizes You Can Win</p>
          <XIcon
            className="text-sm cursor-pointer"
            onClick={() => setShowInstructions(false)}
          />
        </div>

        {/* Prize list */}
        <div className="flex flex-col gap-2 overflow-y-auto pr-2">
          {prizes.map((prize, index) => {
            if (prize.type === 4) return null;

            return (
              <div key={index} className="flex items-center gap-2">
                <img
                  src={
                    getFileUrl(prize.imageFile) ??
                    imgPaths.ball.purple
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
        <div className="flex flex-col gap-3">
          <span className="text-md font-bold">
            The more you shop, the more chances you get to win!
          </span>
          <span className="text-md">
            For every <strong>${widgetSettings?.creditPerAmount} spent</strong>,
            you’ll earn <strong>1 Game Credit</strong>. Use your Game Credits to
            unlock exciting games and stand a chance to win exclusive prizes
            with every play.
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden flex flex-col items-center font-pixel"
      style={{
        backgroundImage: imgPaths.backgroundImage,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Top UI - Header Bubble */}
      <div className="relative mt-8 z-10 w-[100%] max-w-[600px] h-32 flex items-center justify-center">
        <img
          src={imgPaths.bubble}
          className="absolute inset-0 w-full h-full"
          alt="UI"
        />
        <div className="relative text-center mb-3 pl-10 text-black leading-tight select-none">
          <h1 className="text-3xl font-bold tracking-wide">Spin & Win</h1>
          <p
            className={`${isMobile ? "text-[14px] mt-1 text-wrap pl-12 pr-16" : "text-lg mt-1"}`}
          >
            {getGameHeader(chances ?? 0)}
          </p>
        </div>
      </div>

      {showInstructions && <InstructionModal />}
      
      {!initialized && <StartGameModal />}

      {/* Main Machine Area */}
      <div
        className={`relative flex-1 w-full flex flex-col items-center justify-center transition-transform duration-500 ${isMobile ? "scale-100" : "scale-110"}`}
      >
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

        {/* The Machine */}
        <div className="relative z-20">
          <img
            src={imgPaths.machine}
            className={`${isMobile ? "w-[280px]" : "w-[300px]"} drop-shadow-2xl rounded-t-full`}
            alt="Machine"
          />

          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[100%] h-20 bg-[#C0A0D5] rounded-[100%] -z-10" />

          {/* Lever Area */}
          <div
            className={`absolute ${isMobile ? "right-[38.7%] bottom-[108px]" : "right-[38.4%] bottom-[115px]"} z-20`}
          >
            {gameState === "idle" && (
              <div
                className={`${isMobile ? "absolute bottom-full left-13 -mb-1 w-36" : "absolute bottom-full left-20 mb-10 w-40"}`}
              >
                <img
                  src={imgPaths.messageLever}
                  className="w-full"
                  alt="Click"
                />
                <span className="absolute inset-0 flex items-center justify-center text-lg text-wrap font-bold text-black pb-3 animate-pulse">
                  Click To Spin
                </span>
              </div>
            )}
            <img
              src={imgPaths.lever}
              className={`cursor-pointer transition-transform duration-300 transform-gpu
                ${isMobile ? "w-16" : "w-18"}
                ${gameState !== "idle" ? "rotate-90" : "active:scale-100"}`}
              onClick={spin}
              alt="Lever"
            />
          </div>

          {/* Animated Ball Drop */}
          {gameState === "spinning" && (
            <img
              src={imgPaths.ball.purple}
              className="absolute left-1/2 bottom-[40px] w-12 -translate-x-1/2 animate-ball-drop"
              alt="Dropping Ball"
            />
          )}
        </div>

        {/* Surface/Floor */}
        <div
          className={`absolute bottom-0 w-full bg-[#EFD9FD] z-10 ${isMobile ? "h-[280px]" : "h-[240px]"}`}
        >
          {/* Red Ball Top Left */}
          <div
            className={`absolute -rotate-1 ${isMobile ? "-left-[3.5%] top-[-35px] w-28" : "left-[19%] top-[-80px] w-44"}`}
          >
            <div
              className={`absolute w-[80%] h-12 bg-[#C0A0D5] rounded-[100%] z-0 ${isMobile ? "bottom-2 right-[-2px]" : "bottom-4 right-[-10px]"}`}
            />
            <img
              alt="red-ball"
              src={imgPaths.ball.red}
              className="relative z-10 w-full select-none"
            />
          </div>

          {/* Purple Ball Bottom Left */}
          <div
            className={`absolute ${isMobile ? "-left-[7%] bottom-[-14px] w-28 rotate-150" : "left-[2%] bottom-[-20px] w-44 rotate-180"}`}
          >
            <div
              className={`absolute w-[80%] h-16 bg-[#C0A0D5] rounded-[100%] z-0 ${isMobile ? "bottom-20 right-[30px] rotate-z-40" : "bottom-25 right-[100px]"}`}
            />
            <img
              alt="purple-ball"
              src={imgPaths.ball.purple}
              className="relative z-10 w-full rotate-12 select-none"
            />
          </div>

          {/* Red Ball Top Right */}
          <div
            className={`absolute ${isMobile ? "-right-[6%] bottom-[30px] rotate-y-180 -rotate-10 w-32" : "right-[18%] top-[-30px] rotate-y-180 -rotate-45 w-44"}`}
          >
            <div
              className={`absolute w-[80%] h-12 bg-[#C0A0D5] rounded-[100%] z-0 ${isMobile ? "bottom-4 -right-[8px] -rotate-z-6" : "bottom-2 right-[8px] rotate-z-315"}`}
            />
            <img
              alt="red-ball"
              src={imgPaths.ball.red}
              className="relative z-10 w-full select-none"
            />
          </div>

          {/* Green Ball Bottom Right */}
          {!isMobile && (
            <img
              src={imgPaths.ball.green}
              className="absolute right-[1%] bottom-[-30px] w-52 -rotate-360 select-none"
              alt="green-ball"
            />
          )}
        </div>
      </div>

      {/* Award Overlay — use absolute instead of fixed so it stays inside the container */}
      {(gameState === "opening" || gameState === "reward") && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          // ↑ Changed from `fixed` to `absolute` — fixed breaks inside a preview container
        >
          {gameState === "reward" && currentPrize && (
            <div className="relative w-[90%] max-w-[300px] flex flex-col items-center">
              <img
                alt="light-ball"
                src={imgPaths.ball.light}
                className="absolute top-1/3 right-4 -translate-y-1/2 w-full opacity-70"
              />

              <div className="relative z-10 flex flex-col items-center text-center space-y-6">
                {/* Prize Text Bubble */}
                <div className="relative pt-12 pb-14 pl-16 pr-14 md:pl-18 md:pr-16 min-w-[300px] md:min-w-[400px] mr-8">
                  <img
                    alt="bubble-top"
                    src={imgPaths.bubble}
                    className="absolute inset-0 w-full h-full -z-10"
                  />

                  <div className="relative text-black">
                    <h2 className="text-lg font-bold">
                      {PRIZE_DETAILS[currentPrize.id].description}
                    </h2>
                  </div>
                </div>

                {/* Open Ball halves */}
                <div className="flex -space-x-13 ml-4">
                  <img
                    alt="gachapon-2"
                    src={imgPaths.gachapon[2]}
                    className="w-40 -rotate-12"
                  />
                  <img
                    alt="gachapon-1"
                    src={imgPaths.gachapon[1]}
                    className="w-40 rotate-12"
                  />
                </div>

                {chances >= 1 && (
                  <button
                    onClick={
                      chances > 0 ? () => setGameState("idle") : resetGame
                    }
                    className="relative group p-12 py-4 transition-transform cursor-pointer active:scale-95"
                  >
                    <img
                      alt="play-again-bubble"
                      src={imgPaths.bubble}
                      className="absolute inset-0 w-full h-full"
                    />
                    <span className="relative text-black text-lg pl-3 font-bold tracking-widest">
                      Play Again
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 z-20 flex justify-center pb-3 md:pb-4 pointer-events-none">
        <p className="flex justify-center items-center gap-2 text-sm font-medium">
          Powered by{" "}
          <img
            className="w-20"
            src={imgPaths.logo}
            alt="ShopXR Logo"
          />
        </p>
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes ball-drop {
              0% { transform: translate(-50%, 0) scale(1); opacity: 1; }
              100% { transform: translate(-50%, 400px) scale(4); opacity: 0.8; }
            }
            @keyframes crack-left {
              0% { transform: translateX(0); }
              100% { transform: translateX(-100px) rotate(-20deg); opacity: 0; }
            }
            @keyframes crack-right {
              0% { transform: translateX(0); }
              100% { transform: translateX(100px) rotate(20deg); opacity: 0; }
            }
            .animate-ball-drop { animation: ball-drop 1.5s forwards ease-in; }
            .animate-crack-left { animation: crack-left 0.8s forwards ease-out; }
            .animate-crack-right { animation: crack-right 0.8s forwards ease-out; }
          `,
        }}
      />
    </div>
  );
};

export default GachaponGame;
