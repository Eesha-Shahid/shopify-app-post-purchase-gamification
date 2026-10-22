/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from "react";
import { useGacha } from "./GachaponContext";
import { Play, XIcon } from "lucide-react";
import { getFileUrl } from "app/utils/file";
import { getGameHeader } from "app/utils/game";
import GachaponIcon from "./GachaponIcon";

const GachaponGame = () => {
  const {
    chances,
    currentPrize,
    prizes,
    widgetSettings,
    PRIZE_DETAILS,
    gameState,
    setGameState,
    spin,
    initialized,
    startGame,
    resetGame,
  } = useGacha();

  //* State for instruction modal
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  const assetPath = "/game_assets/gachapon/";

  const imgPaths = {
    logo: "/assets/logos/shopxr white logo - ecommerce post checkout purchase gamification software solution for shopify wordpress woocommerce.png",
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
      2: `${assetPath}gachapon2.webp`,
    },
  };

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
              Click on the lever to spin it and win amazing prizes. You have 3
              game credits.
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
      <div className="bg-white text-black py-10 rounded-3xl max-w-sm w-full flex flex-col gap-3 max-h-[90vh]">
        {/* Header */}
        <div className="flex justify-between items-center pl-10 pr-4">
          <p className="text-lg font-bold">Prizes You Can Win</p>
          <XIcon className="text-sm cursor-pointer" onClick={() => setShowInstructions(false)} />
        </div>

        {/* Scrollable inner */}
        <div className="overflow-y-auto px-2 mx-2 
          [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent 
        [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full">
          <div className="flex flex-col gap-2 pl-8 pr-2">
            {prizes.map((prize, index) => {
              if (prize.type === 4) return null;
              return (
                <div key={index} className="flex items-center gap-2">
                  <img src={getFileUrl(prize.imageFile) ?? imgPaths.ball.purple} alt={prize.name} className="w-18 h-18 object-contain" />
                  <p className="text-md">{prize.name}</p>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-3 px-8 pt-3">
            <span className="text-md font-bold">The more you shop, the more chances you get to win!</span>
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

  return (
    <div
      className={`relative w-full h-[100dvh] overflow-hidden flex flex-col items-center font-pixel
      `}
      style={{
        backgroundImage: "url('/game_assets/gachapon/gachapon_mobile _bg.webp')",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Top UI - Header Bubble */}
      <div className="relative mt-8 z-10 w-[100%] max-w-[600px] min-h-[128px] pt-[25px] pb-[23px] flex items-center justify-center">
        <img
          src={imgPaths.bubble}
          className="absolute inset-[-10px] w-full h-full"
          alt="UI"
        />
        <div className="relative text-center mb-8 pl-6 md:pl-4 text-black leading-tight select-none">
          <h1 className="text-2xl md:text-3xl font-bold tracking-wide">
            Spin & Win
          </h1>
          <p className="text-[14px] mt-1 text-wrap pl-8 md:pl-10 pr-10 md:pr-12">
            {getGameHeader(chances ?? 0)}
          </p>
        </div>
      </div>

      {showInstructions && <InstructionModal />}

      {!initialized && <StartGameModal />}

      {/* Main Machine Area */}
      <div className="relative flex-1 w-full flex flex-col items-center justify-center transition-transform duration-500 scale-100">
        {/* Game Prize Instructions */}
        {widgetSettings && widgetSettings.iconDisplay === "enabled" && (
          <GachaponIcon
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
            onClick={spin}
            className="drop-shadow-2xl rounded-t-full cursor-pointer
            w-[180px] md:w-[280px] lg:w-[180px] 2xl:w-[280px]
            scale-100 md:scale-110 lg:scale-100 2xl:scale-110"
            alt="Machine"
          />

          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[100%] h-20 bg-[#C0A0D5] rounded-[100%] -z-10" />

          {/* Lever Area */}
          <div
            className="absolute z-20
              right-[39%] md:right-[38.7%] lg:right-[39%] 2xl:right-[38.7%]
              bottom-[71px] md:bottom-[108px] lg:bottom-[71px] 2xl:bottom-[100px]"
          >
            {gameState === "idle" && (
              // eslint-disable-next-line jsx-a11y/no-static-element-interactions
              <div
                className="absolute bottom-full -mb-1 cursor-pointer
                left-7 md:left-13 lg:left-7 2xl:left-13 
                w-28 md:w-36 lg:w-28 2xl:w-36"
                onClick={spin}
              >
                <img
                  src={imgPaths.messageLever}
                  className="w-full"
                  alt="Click"
                />
                <span
                  className="absolute inset-0 flex items-center justify-center text-wrap font-bold text-black pb-3 animate-pulse 
                text-sm md:text-lg lg:text-sm  2xl:text-lg"
                >
                  Click To Spin
                </span>
              </div>
            )}
            <img
              src={imgPaths.lever}
              className={`cursor-pointer transition-transform duration-300 transform-gpu 
                ${gameState !== "idle" ? "rotate-90" : "active:scale-100"}
                w-10 md:w-16 lg:w-10  2xl:w-16`}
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
        <div className="absolute bottom-0 w-full bg-[#EFD9FD] z-10 h-[280px]">
          {/* Red Ball Top Left */}
          <div className="absolute -rotate-1 -left-[3.5%] top-[-35px] w-24 md:w-28 lg:w-24 2xl:w-28">
            <div className="absolute w-[80%] h-12 bg-[#C0A0D5] rounded-[100%] z-0 bottom-2 right-[-2px]" />
            <img
              alt="red-ball"
              src={imgPaths.ball.red}
              className="relative z-10 w-full select-none"
            />
          </div>

          {/* Purple Ball Bottom Left */}
          <div className="absolute -left-[7%] bottom-[-14px] rotate-150 w-24 md:w-28 lg:w-24 2xl:w-28">
            <div className="absolute w-[80%] h-16 bg-[#C0A0D5] rounded-[100%] z-0 bottom-20 right-[30px] rotate-z-40" />
            <img
              alt="purple-ball"
              src={imgPaths.ball.purple}
              className="relative z-10 w-full rotate-12 select-none"
            />
          </div>

          {/* Red Ball Top Right */}
          <div className="absolute -right-[6%] bottom-[30px] rotate-y-180 -rotate-10 w-28 md:w-32 lg:w-28 2xl:w-32">
            <div className="absolute w-[80%] h-12 bg-[#C0A0D5] rounded-[100%] z-0 bottom-4 -right-[8px] -rotate-z-6" />
            <img
              alt="red-ball"
              src={imgPaths.ball.red}
              className="relative z-10 w-full select-none"
            />
          </div>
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
              <div className="relative z-10 flex flex-col items-center text-center gap-2">                
                {/* Open Ball halves displayed like award_display.webp */}
                <div className="relative flex flex-col items-center">
                  {/* Prize Text Bubble */}
                  <div
                    className="relative 
                    mr-5 sm:mr-8 md:mr-8 lg:mr-5 xl:mr-8
                    pt-12 lg:pt-8 lg-expanded:pt-8 xl:pt-12 
                    pb-14 lg:pb-10 lg-expanded:pb-10 xl:pb-14
                    pl-16 sm:pl-22 md:pl-18 lg:pl-12 lg-expanded:pl-12 xl:pl-14 xl-mid:pl-18
                    pr-14 sm:pr-16 md:pr-16 lg:pr-10 lg-expanded:pr-10 xl:pr-12 xl-mid:pr-14
                    w-[300px]! sm:w-[500px]! md:w-[400px]! lg:w-[300px]! lg-expanded:w-[280px]! lg-max:w-[300px]! xl:w-[300px]! xl-mid:w-[440px]!"
                  >
                    <img
                      alt="bubble-top"
                      src={imgPaths.bubble}
                      className="absolute inset-0 w-full h-full -z-10"
                    />

                    <div className="relative text-black">
                      <h2 className="text-md sm:text-lg lg:text-sm lg-expanded:text-[10px] lg-max:text-sm xl:text-sm xl-mid:text-lg font-bold">
                        {PRIZE_DETAILS[currentPrize.id].description}
                      </h2>
                    </div>
                  </div>
                  <img
                    alt="light-ball"
                    src={imgPaths.ball.light}
                    className={`opacity-70 pointer-events-none
                      w-64! lg:w-34! xl:w-64!`}
                  />
                  {/* Open Ball halves */}
                  <div className="flex -space-x-13 
                    ml-6 lg:ml-2 xl:ml-6!
                    -mt-38 lg:-mt-20 xl:-mt-38!">
                    <img
                      alt="gachapon-2"
                      src={imgPaths.gachapon[2]}
                      className="w-40! lg:w-24! xl:w-40! -rotate-12"
                    />
                    <img
                      alt="gachapon-1"
                      src={imgPaths.gachapon[1]}
                      className="w-40! lg:w-24! xl:w-40! rotate-12"
                    />
                  </div>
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
                    <span className="relative text-black pl-3 font-bold tracking-widest
                      text-lg lg:text-sm xl:text-md">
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
        <p className="flex justify-center items-center text-sm font-medium text-white">
          Powered by{" "}
          <img className="w-18" src={imgPaths.logo} alt="ShopXR Logo" />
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
