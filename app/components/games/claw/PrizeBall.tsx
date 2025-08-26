import React from "react";
import { Ball } from "./ClawContext";

interface PrizeBallProps {
  position: Ball;
  index: number;
  isGrabbed: boolean;
}

const PrizeBall: React.FC<PrizeBallProps> = ({
  position,
  index,
  isGrabbed,
}) => {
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

  // Don't render if this ball is grabbed
  if (isGrabbed) {
    return null;
  }

  return (
    <div
      className={`absolute w-7 h-7 ${
        ballColors[index % ballColors.length]
      } rounded-full border-2 border-white shadow-lg hover:scale-110 transition-transform duration-200`}
      style={{
        left: `${position.x}%`,
        bottom: `${position.y}px`,
        transform: "translateX(-50%)",
        zIndex: Math.max(1, 50 - position.y), // Keep balls at low z-index (1-50)
      }}
    >
      <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white">
        {ballSymbols[index % ballSymbols.length]}
      </div>
      {/* Ball shine effect */}
      <div className="absolute top-1 left-1 w-2 h-2 bg-white/60 rounded-full"></div>
    </div>
  );
};

export default PrizeBall;
