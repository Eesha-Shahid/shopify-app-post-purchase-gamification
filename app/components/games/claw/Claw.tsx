import React from "react";
import { useClawGame } from "./ClawContext";

const Claw: React.FC = () => {
  const { clawPosition, isClawDescending, clawGrabPosition, grabbedBall } =
    useClawGame();

  // Use grab position when descending, otherwise use normal position
  const currentPosition = isClawDescending ? clawGrabPosition : clawPosition.y;
  const gameAreaHeight = 320;

  const ballColors: string[] = [
    "bg-red-400",
    "bg-blue-400",
    "bg-green-400",
    "bg-purple-400",
    "bg-pink-400",
    "bg-yellow-400",
    "bg-indigo-400",
    "bg-orange-400",
    "bg-teal-400",
    "bg-cyan-400",
    "bg-emerald-400",
    "bg-rose-400",
  ];

  const ballSymbols: string[] = ["?", "★", "♦", "●", "▲", "♠", "♥", "♣"];

  return (
    <>
      {/* Fixed Chain - always extends from top to claw position */}
      <div
        className="absolute w-0.5 bg-gray-600 transition-all duration-1000"
        style={{
          left: `${clawPosition.x}%`,
          top: "0px",
          height: `${(currentPosition / 100) * gameAreaHeight}px`,
          transform: "translateX(-50%)",
          zIndex: 10,
        }}
      ></div>

      {/* Claw Body */}
      <div
        className="absolute transition-all duration-1000"
        style={{
          left: `${clawPosition.x}%`,
          top: `${currentPosition}%`,
          transform: "translate(-50%, -50%)",
          zIndex: 20,
        }}
      >
        {/* Claw */}
        <div className="relative">
          <div className="w-8 h-6 bg-yellow-500 rounded-t-lg border-2 border-yellow-600 flex items-end justify-center">
            <div className="text-xs">🦾</div>
          </div>
          {/* Claw Arms */}
          <div className="absolute -bottom-1 left-1 w-1 h-3 bg-yellow-600 rotate-12"></div>
          <div className="absolute -bottom-1 right-1 w-1 h-3 bg-yellow-600 -rotate-12"></div>

          {/* Grabbed Ball - appears below claw when grabbed */}
          {grabbedBall && (
            <div
              className={`absolute w-7 h-7 ${
                ballColors[grabbedBall.index % ballColors.length]
              } rounded-full border-2 border-white shadow-lg`}
              style={{
                left: "50%",
                top: "100%",
                transform: "translate(-50%, -50%)",
                zIndex: 21,
              }}
            >
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white">
                {ballSymbols[grabbedBall.index % ballSymbols.length]}
              </div>
              {/* Ball shine effect */}
              <div className="absolute top-1 left-1 w-2 h-2 bg-white/60 rounded-full"></div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default Claw;
