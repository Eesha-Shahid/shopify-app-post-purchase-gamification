import React, { useEffect, useState } from "react";
import { useClawGame } from "./ClawContext";
import { Rarity } from "./prizeLogic";

type AnimationStage = "opening" | "revealing";

const PrizeReveal: React.FC = () => {
  const { currentPrize, showPrizeReveal, closePrizeReveal } = useClawGame();
  const [animationStage, setAnimationStage] =
    useState<AnimationStage>("opening");

  useEffect(() => {
    if (showPrizeReveal) {
      setAnimationStage("opening");
      const timer = setTimeout(() => {
        setAnimationStage("revealing");
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [showPrizeReveal]);

  const getRarityColor = (rarity: Rarity): string => {
    switch (rarity) {
      case "legendary":
        return "from-purple-600 to-pink-600";
      case "rare":
        return "from-yellow-500 to-orange-500";
      case "uncommon":
        return "from-blue-500 to-cyan-500";
      default:
        return "from-gray-500 to-gray-600";
    }
  };

  const getRarityTextColor = (rarity: Rarity): string => {
    switch (rarity) {
      case "legendary":
        return "text-purple-600";
      case "rare":
        return "text-yellow-600";
      case "uncommon":
        return "text-blue-600";
      default:
        return "text-gray-600";
    }
  };

  if (!showPrizeReveal || !currentPrize) return null;

  return (
    <div
      className="fixed inset-0 bg-black/80 flex items-center justify-center"
      style={{ zIndex: 99999 }}
    >
      <div
        className="bg-white rounded-2xl p-8 max-w-sm w-full mx-4 text-center relative"
        style={{ zIndex: 100000 }}
      >
        <h2 className="!text-2xl !font-bold !mb-6 text-gray-800">
          Prize Reveal!
        </h2>

        <div className="relative mb-6">
          {animationStage === "opening" ? (
            <div className="w-32 h-32 mx-auto bg-gradient-to-br from-red-400 to-red-600 rounded-full flex items-center justify-center animate-bounce">
              <div className="text-white text-4xl">🥚</div>
            </div>
          ) : (
            <div
              className={`w-32 h-32 mx-auto bg-gradient-to-br ${getRarityColor(
                currentPrize.rarity,
              )} rounded-full flex items-center justify-center animate-pulse`}
            >
              <div className="text-6xl">{currentPrize.icon}</div>
            </div>
          )}
        </div>

        {animationStage === "revealing" && (
          <div className="animate-fadeIn">
            <h3 className="!text-xl !font-semibold !mb-2 text-gray-800">
              {currentPrize.name}
            </h3>
            <p
              className={`!text-sm !font-medium !mb-4 ${getRarityTextColor(currentPrize.rarity)}`}
            >
              {currentPrize.rarity.charAt(0).toUpperCase() +
                currentPrize.rarity.slice(1)}
            </p>
            <button
              onClick={closePrizeReveal}
              className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg font-medium transition-colors"
            >
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrizeReveal;
