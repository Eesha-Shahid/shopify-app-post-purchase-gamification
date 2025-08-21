import React, { useState } from "react";
import FlappyPrize from "./FlappyPrize";

interface LeaderboardPlayer {
  position: number;
  name: string;
  score: number;
}

interface FlappyLeaderBoardProps {
  onContinue: () => void;
  onClose: () => void;
  embedded?: boolean;
  isGameOver?: boolean;
}

const FlappyLeaderBoard: React.FC<FlappyLeaderBoardProps> = ({
  onContinue,
  onClose,
  embedded = false,
  isGameOver = false,
}) => {
  const [showPrizeModal, setShowPrizeModal] = useState<boolean>(false);

  // Dummy leaderboard data
  const leaderboardData: LeaderboardPlayer[] = [
    { position: 1, name: "SkyMaster", score: 287 },
    { position: 2, name: "FlappyPro", score: 245 },
    { position: 3, name: "BirdWhisperer", score: 198 },
    { position: 4, name: "WingCommander", score: 156 },
    { position: 5, name: "FeatherFly", score: 134 },
  ];

  const getMedalIcon = (position: number): string => {
    switch (position) {
      case 1:
        return "🥇";
      case 2:
        return "🥈";
      case 3:
        return "🥉";
      default:
        return `${position}`;
    }
  };

  const getPositionColor = (position: number): string => {
    switch (position) {
      case 1:
        return "text-yellow-400";
      case 2:
        return "text-gray-300";
      case 3:
        return "text-orange-400";
      default:
        return "text-gray-600";
    }
  };

  // If embedded, return just the leaderboard content without modal wrapper
  if (embedded) {
    return (
      <>
        <div className="h-full flex flex-col">
          {/* Header */}
          <div className="text-center mb-3 md:mb-4 flex-shrink-0">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-2 drop-shadow-lg">
              <span className="text-3xl md:text-4xl">🏆</span>
              <span className="text-3xl md:text-4xl"> LEADERBOARD </span>
              <span className="text-3xl md:text-4xl">🏆</span>
            </h2>
            <div className="w-full h-1 bg-yellow-300 rounded-full"></div>
          </div>

          {/* Leaderboard Table */}
          <div className="bg-white/20 rounded-lg p-3 md:p-4 mb-2 md:mb-2 backdrop-blur-sm flex-1 min-h-0">
            <div className="space-y-2 md:space-y-2 h-full overflow-y-auto md:overflow-visible">
              {leaderboardData.map((player, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between p-2 md:p-2 rounded-lg transition-all duration-200 ${
                    player.position <= 3
                      ? "bg-white/30 shadow-lg transform hover:scale-105"
                      : "bg-white/15"
                  }`}
                >
                  {/* Position/Medal and Player Info - Single Row on Desktop */}
                  <div className="flex items-center space-x-2 md:space-x-4 flex-1">
                    <div
                      className={`text-2xl md:text-2xl font-bold w-6 md:w-8 text-center flex-shrink-0 ${getPositionColor(
                        player.position,
                      )}`}
                    >
                      {getMedalIcon(player.position)}
                    </div>
                    <div className="flex items-center space-x-2 md:flex md:items-center md:space-x-2">
                      <div className="text-white font-medium text-lg md:text-lg">
                        {player.name}
                      </div>
                      <div className="text-blue-100 text-sm md:text-lg md:ml-2">
                        (Rank #{player.position})
                      </div>
                    </div>
                  </div>

                  {/* Score */}
                  <div className="text-right flex items-center space-x-2">
                    <div className="text-green-800 font-bold text-xl md:text-2xl">
                      {player.score}
                    </div>
                    <div className="text-gray-800 text-xs md:hidden">
                      points
                    </div>
                    <div className="text-gray-800 text-sm hidden md:inline">
                      pts
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Continue Button */}
          <div className="text-center flex-shrink-0">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation(); // Prevent event bubbling
                onContinue();
              }}
              className="bg-green-500/95 hover:bg-green-500 text-white font-medium py-2 md:py-2 px-6 md:px-6 rounded-full shadow-lg transform hover:scale-105 transition-all duration-200 text-lg md:text-xl cursor-pointer"
            >
              {isGameOver ? "Play Again" : "▶ Start Game"}
            </button>
          </div>
        </div>

        {/* Prize Modal */}
        {showPrizeModal && (
          <FlappyPrize onClose={() => setShowPrizeModal(false)} />
        )}
      </>
    );
  }

  return (
    <>
      <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-10 p-4">
        <div
          className="bg-gradient-to-b from-blue-400 to-blue-600 rounded-xl shadow-2xl border-4 border-yellow-300 w-full h-full max-h-full overflow-hidden
                        md:w-auto md:h-auto md:max-w-2xl md:min-w-[600px] md:max-h-[500px]
                        flex flex-col"
        >
          <div className="flex-1 overflow-y-auto p-4 md:p-8">
            {/* Header */}
            <div className="text-center mb-4 md:mb-6 flex-shrink-0">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-2 drop-shadow-lg">
                🏆 LEADERBOARD 🏆
              </h2>
              <div className="w-full h-1 bg-yellow-300 rounded-full"></div>
            </div>

            {/* Leaderboard Table */}
            <div className="bg-white/20 rounded-lg p-3 md:p-4 mb-3 md:mb-4 backdrop-blur-sm flex-1 min-h-0">
              <div className="space-y-2 md:space-y-2 h-full overflow-y-auto md:overflow-visible">
                {leaderboardData.map((player, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-between p-2 md:p-2 rounded-lg transition-all duration-200 ${
                      player.position <= 3
                        ? "bg-white/30 shadow-lg transform hover:scale-105"
                        : "bg-white/15"
                    }`}
                  >
                    {/* Position/Medal and Player Info - Single Row on Desktop */}
                    <div className="flex items-center space-x-2 md:space-x-4 flex-1">
                      <div
                        className={`text-xl md:text-xl font-bold w-6 md:w-8 text-center flex-shrink-0 ${getPositionColor(
                          player.position,
                        )}`}
                      >
                        {getMedalIcon(player.position)}
                      </div>
                      <div className="md:flex md:items-center md:space-x-2">
                        <div className="text-white font-semibold text-base md:text-base">
                          {player.name}
                        </div>
                        <div className="text-blue-100 text-xs md:text-sm md:ml-2">
                          (Rank #{player.position})
                        </div>
                      </div>
                    </div>

                    {/* Score */}
                    <div className="text-right flex-shrink-0">
                      <div className="text-yellow-300 font-bold text-lg md:text-lg">
                        {player.score}
                      </div>
                      <div className="text-blue-100 text-xs md:hidden">
                        points
                      </div>
                      <div className="text-blue-100 text-sm hidden md:inline">
                        pts
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Prize Button */}
            <div className="text-center mb-3 md:mb-3 flex-shrink-0">
              <button
                onClick={() => setShowPrizeModal(true)}
                className="bg-yellow-400 hover:bg-yellow-500 text-gray-800 font-bold py-1.5 md:py-2 px-3 md:px-4 rounded-full shadow-lg transform hover:scale-105 transition-all duration-200 flex items-center justify-center mx-auto text-sm md:text-sm"
              >
                🎁 View Prizes
              </button>
            </div>

            {/* Continue Button */}
            <div className="text-center flex-shrink-0">
              <button
                onClick={onContinue}
                className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 md:py-2 px-4 md:px-6 rounded-full shadow-lg transform hover:scale-105 transition-all duration-200 text-base md:text-lg"
              >
                ▶ Continue to Game
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Prize Modal */}
      {showPrizeModal && (
        <FlappyPrize onClose={() => setShowPrizeModal(false)} />
      )}
    </>
  );
};

export default FlappyLeaderBoard;
