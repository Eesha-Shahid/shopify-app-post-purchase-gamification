import { useEffect } from "react";
import { useGacha } from "./GachaponContext";

const GachaponGame = () => {
  const { chances, prize, gameState, setGameState, isMobile, spin, resetGame } =
    useGacha();

  const assetPath = "/game_assets/gachapon/";

  useEffect(() => {
    const bodyStyle = {
      overflow: document.body.style.overflow,
      height: document.body.style.height,
      touchAction: document.body.style.touchAction,
    };
    const htmlStyle = {
      overflow: document.documentElement.style.overflow,
      height: document.documentElement.style.height,
    };

    document.body.style.overflow = "hidden";
    document.body.style.height = "100dvh";
    document.body.style.touchAction = "none";
    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.height = "100dvh";

    return () => {
      document.body.style.overflow = bodyStyle.overflow;
      document.body.style.height = bodyStyle.height;
      document.body.style.touchAction = bodyStyle.touchAction;
      document.documentElement.style.overflow = htmlStyle.overflow;
      document.documentElement.style.height = htmlStyle.height;
    };
  }, []);

  return (
    <div
      className="relative w-screen h-[100dvh] overflow-hidden overscroll-none flex flex-col items-center font-pixel"
      style={{
        backgroundImage: `url(${assetPath}${isMobile ? "gachapon_mobile _bg.webp" : "gachapon_desktop_bg.webp"})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Top UI - Header Bubble */}
      <div className="relative mt-8 z-10 w-[100%] max-w-[600px] h-32 flex items-center justify-center">
        <img
          src={`${assetPath}bubble_top.webp`}
          className="absolute inset-0 w-full h-full"
          alt="UI"
        />
        <div className="relative text-center mb-3 pl-10 text-black leading-tight select-none">
          <h1 className="text-3xl font-bold tracking-wide">Spin & Win</h1>
          <p
            className={`${isMobile ? "text-[14px] mt-1 text-wrap pr-4" : "text-lg mt-1"}`}
          >
            You have <span className="font-bold ">{chances}</span> game credits
            left. Spin to reveal your prize!
          </p>
        </div>
      </div>

      {/* Main Machine Area */}
      <div
        className={`relative flex-1 w-full flex flex-col items-center justify-center transition-transform duration-500 ${isMobile ? "scale-100" : "scale-110"}`}
      >
        {/* The Machine */}
        <div className="relative z-20">
          <img
            src={`${assetPath}gachapon_machine.webp`}
            className={`${isMobile ? "w-[280px]" : "w-[300px]"} drop-shadow-2xl rounded-t-full`}
            alt="Machine"
          />

          {/* MACHINE OVAL SHADOW (Base) */}

          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[100%] h-20 bg-[#C0A0D5] rounded-[100%] -z-10" />

          {/* Lever Area */}
          <div
            className={`absolute ${isMobile ? "right-[38.7%] bottom-[108px]" : "right-[38.4%] bottom-[115px]"} z-20`}
          >
            {gameState === "idle" && (
              <div
                className={`${isMobile ? "absolute bottom-full left-13 -mb-1 w-36" : "absolute bottom-full left-20 mb-10 w-40 "}`}
              >
                <img
                  src={`${assetPath}bubble_message_lever.webp`}
                  className="w-full"
                  alt="Click"
                />
                <span className="absolute inset-0 flex items-center justify-center text-lg text-wrap font-bold text-black pb-3 animate-pulse">
                  Click To Spin
                </span>
              </div>
            )}
            <img
              src={`${assetPath}lever.webp`}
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
              src={`${assetPath}ball_purple.webp`}
              className="absolute left-1/2 bottom-[40px] w-12 -translate-x-1/2 animate-ball-drop"
              alt="Dropping Ball"
            />
          )}
        </div>

        {/* Surface/Floor decorations from reference */}
        {
          <div
            className={`absolute bottom-0 w-full bg-[#EFD9FD] z-10 ${isMobile ? "h-[280px]" : "h-[240px]"}`}
          >
            {/* Left Side Balls */}

            {/* Red Ball Top Left */}
            <div
              className={`absolute -rotate-1 ${isMobile ? "-left-[3.5%] top-[-35px] w-28" : "left-[19%] top-[-80px] w-44"}`}
            >
              <div
                className={`absolute w-[80%] h-12 bg-[#C0A0D5] rounded-[100%] z-0 ${isMobile ? "bottom-2 right-[-2px]" : "bottom-4 right-[-10px]"}`}
              />
              <img
                src={`${assetPath}ball_red.webp`}
                className="relative z-10 w-full select-none"
              />
            </div>
            {/* Purple Ball Bottom Left */}
            <div
              className={`absolute ${isMobile ? "-left-[7%] bottom-[-14px] w-28 rotate-150" : "left-[2%] bottom-[-20px] w-44 rotate-180"}`}
            >
              <div
                className={`absolute  w-[80%] h-16 bg-[#C0A0D5] rounded-[100%] z-0 ${isMobile ? "bottom-20 right-[30px] rotate-z-40" : "bottom-25 right-[100px]"}`}
              />
              <img
                src={`${assetPath}ball_purple.webp`}
                className="relative z-10 w-full rotate-12 select-none"
              />
            </div>

            {/* Right Side Balls */}
            {/* <img
              src={`${assetPath}ball_red.webp`}
              className="absolute right-[18%] top-[-30px] rotate-y-180 -rotate-45 w-44 select-none"
              alt=""
            /> */}
            {/* Red Ball Top Right */}
            <div
              className={`absolute ${isMobile ? "-right-[6%] bottom-[30px] rotate-y-180 -rotate-10 w-32" : "right-[18%] top-[-30px] rotate-y-180 -rotate-45 w-44"}`}
            >
              <div
                className={`absolute w-[80%] h-12 bg-[#C0A0D5] rounded-[100%] z-0  ${isMobile ? "bottom-4 -right-[8px] -rotate-z-6" : "bottom-2 right-[8px] rotate-z-315"}`}
              />
              <img
                src={`${assetPath}ball_red.webp`}
                className="relative z-10 w-full select-none"
              />
            </div>

            {/* Green Ball Bottom Right */}
            {!isMobile && (
              <img
                src={`${assetPath}ball_green.webp`}
                className="absolute right-[1%] bottom-[-30px] w-52 -rotate-360 select-none"
                alt=""
              />
            )}
          </div>
        }
      </div>

      {/* Award Overlay */}
      {(gameState === "opening" || gameState === "reward") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          {/* {gameState === "opening" && (
            <div className="relative flex items-center justify-center">
              <img
                src={`${assetPath}light.webp`}
                className="absolute w-[500px] animate-ping opacity-50"
              />
              <img
                src={`${assetPath}gachapon2.webp`}
                className="w-32 animate-craack-left"
              />
              <img
                src={`${assetPath}gachapon1.webp`}
                className="w-32 animate-crack-right"
              />
            </div>
          )} */}

          {gameState === "reward" && (
            <div className="relative w-[90%] max-w-[300px] flex flex-col items-center">
              <img
                src={`${assetPath}light.webp`}
                className="absolute top-1/3 right-4 -translate-y-1/2 w-full opacity-70"
              />

              <div className="relative z-10 flex flex-col items-center text-center space-y-6">
                {/* Prize Text Bubble */}
                <div className="relative p-8 pr-3 min-w-[400px] md:min-w-[500px] mr-8">
                  <img
                    src={`${assetPath}bubble_top.webp`}
                    className="absolute inset-0 w-full h-full"
                  />
                  <div className="relative text-black">
                    <h2 className="text-xl font-bold">
                      {prize === "Better luck next time"
                        ? "Oops!"
                        : "Congratulation!"}
                    </h2>
                    <p className="text-lg mt-1 font-semibold">{prize}</p>
                  </div>
                </div>

                {/* Open Ball halves displayed like award_display.webp */}
                <div className="flex -space-x-13 ml-4">
                  <img
                    src={`${assetPath}gachapon2.webp`}
                    className="w-40 -rotate-12"
                  />
                  <img
                    src={`${assetPath}gachapon1.webp`}
                    className="w-40 rotate-12"
                  />
                </div>

                <button
                  onClick={chances > 0 ? () => setGameState("idle") : resetGame}
                  className="relative group p-12 py-4 transition-transform cursor-pointer active:scale-95"
                >
                  <img
                    src={`${assetPath}bubble_top.webp`}
                    className="absolute inset-0 w-full h-full"
                  />
                  <span className="relative text-black text-lg pl-3 font-bold tracking-widest">
                    {chances > 0 ? "Play Again" : "Play Again"}
                  </span>
                </button>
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
            src="/logos/logo.png"
            alt="ShopXR Logo"
          />
        </p>
      </div>

      {/* Custom Styles for animations */}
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