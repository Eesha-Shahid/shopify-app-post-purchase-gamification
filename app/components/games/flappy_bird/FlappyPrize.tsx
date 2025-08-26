import React from "react";

interface Prize {
  position: number;
  medal: string;
  title: string;
  prize: string;
  description: string;
  color: string;
  textColor: string;
}

interface FlappyPrizeProps {
  onClose: () => void;
}

const FlappyPrize: React.FC<FlappyPrizeProps> = ({ onClose }) => {
  const prizes: Prize[] = [
    {
      position: 1,
      medal: "🥇",
      title: "1st Place",
      prize: "Golden Bird Trophy",
      description: "Exclusive golden bird skin + 1000 bonus points",
      color: "from-yellow-500 to-yellow-600",
      textColor: "text-yellow-100",
    },
    {
      position: 2,
      medal: "🥈",
      title: "2nd Place",
      prize: "Silver Wings Badge",
      description: "Premium silver bird skin + 500 bonus points",
      color: "from-gray-400 to-gray-600",
      textColor: "text-gray-100",
    },
    {
      position: 3,
      medal: "🥉",
      title: "3rd Place",
      prize: "Bronze Feather Medal",
      description: "Special bronze bird skin + 250 bonus points",
      color: "from-orange-400 to-orange-600",
      textColor: "text-orange-100",
    },
  ];

  return (
    <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-20 p-2 md:p-4">
      <div
        className="bg-gradient-to-b from-purple-500 to-purple-700 rounded-xl shadow-2xl border-4 border-yellow-300 w-full h-full max-h-full overflow-hidden
                      md:w-auto md:h-auto md:max-w-2xl md:min-w-[550px] md:max-h-[480px]
                      flex flex-col"
      >
        <div className="flex-1 overflow-y-auto p-3 md:p-4">
          {/* Header */}
          <div className="text-center mb-3 md:mb-4 flex-shrink-0">
            <h2 className="!text-2xl md:!text-2xl !font-medium text-white mb-2 drop-shadow-lg">
              🎁 TOURNAMENT PRIZES 🎁
            </h2>
            <div className="w-full h-1 bg-yellow-300 rounded-full"></div>
          </div>

          {/* Prize Cards */}
          <div className="space-y-2 md:space-y-3 mb-3 md:mb-4 flex-1 overflow-y-auto">
            {prizes.map((prize, index) => (
              <div
                key={index}
                className={`bg-gradient-to-r ${prize.color} rounded-lg p-2 md:p-3 shadow-lg transform transition-all duration-200`}
              >
                <div className="flex items-center space-x-2 md:space-x-3">
                  {/* Medal */}
                  <div className="text-2xl md:text-3xl flex-shrink-0">
                    {prize.medal}
                  </div>

                  {/* Prize Info - Horizontal Layout */}
                  <div className="flex-1 min-w-0">
                    {/* Mobile: Vertical Layout */}
                    <div className="md:hidden">
                      <h3 className="text-base font-bold text-white truncate mb-1">
                        {prize.title}
                      </h3>
                      <div className="text-white font-semibold mb-1 text-sm">
                        {prize.prize}
                      </div>
                      <div
                        className={`text-xs ${prize.textColor} leading-tight`}
                      >
                        {prize.description}
                      </div>
                    </div>

                    {/* Desktop: Horizontal Layout */}
                    <div className="hidden md:flex md:items-center md:justify-between">
                      <div className="flex-1 min-w-0 mr-3">
                        <h3 className="!text-lg !font-medium text-white truncate">
                          {prize.title}
                        </h3>
                        <div className="text-white font-medium text-sm">
                          {prize.prize}
                        </div>
                      </div>
                      <div
                        className={`text-sm ${prize.textColor} leading-tight flex-shrink-0 max-w-xs text-right`}
                      >
                        {prize.description}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Instructions */}
          <div className="bg-white/20 rounded-lg p-2 md:p-3 mb-3 md:mb-4 backdrop-blur-sm flex-shrink-0">
            <h4 className="text-white font-medium mb-2 text-center !text-lg md:!text-xl">
              📋 How to Win:
            </h4>
            <div className="text-purple-100 text-sm md:text-[16px] space-y-1">
              <p>• Play daily tournaments to compete for prizes</p>
              <p>• Higher scores = better ranking</p>
              <p>• Prizes reset every week</p>
              <p>• Keep practicing to improve your skills!</p>
            </div>
          </div>
        </div>
        {/* Floating Close Button */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-purple-600/35 to-transparent p-6 md:p-4">
          <div className="text-center">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation(); // Prevent event bubbling
                onClose();
              }}
              className="bg-red-500 hover:bg-red-600 text-white font-medium py-1.5 md:py-2 px-5 md:px-4 rounded-full shadow-lg transform hover:scale-105 transition-all duration-200 text-lg md:text-lg border-2 border-white/20 cursor-pointer"
            >
              ✕ Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlappyPrize;
