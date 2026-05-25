import { motion } from "motion/react";
import { SpinPrize } from "./types";
import { Play } from "lucide-react";

// Renders the configured prize icon format inside the reveal modal.
const PrizeIcon = ({ prize }: { prize: SpinPrize | null }): JSX.Element | null => {
  if (!prize) {
    return null;
  }

  // Handles emoji icon configuration.
  if (prize.icon) {
    return <span>{prize.icon}</span>;
  }

  // Handles image URL or local image source configuration.
  else if (prize.iconImage) {
    return (
      <img
        src={prize.iconImage}
        alt={prize.name}
        className="h-16 w-16 object-contain mx-auto"
      />
    );
  }
  return null;
};

// Wheel component that draws the dynamic prize slices and text.
export function Wheel({
  prizes,
  rotation,
  isSpinning,
}: {
  prizes: SpinPrize[];
  rotation: number;
  isSpinning: boolean;
}) {
  const segmentAngle = 360 / prizes.length;

  // Builds each SVG pie-slice path for the wheel.
  const createSegmentPath = (index: number): string => {
    const startAngle = (index * segmentAngle - 90) * (Math.PI / 180);
    const endAngle = ((index + 1) * segmentAngle - 90) * (Math.PI / 180);
    const radius = 200;

    const x1 = 200 + radius * Math.cos(startAngle);
    const y1 = 200 + radius * Math.sin(startAngle);
    const x2 = 200 + radius * Math.cos(endAngle);
    const y2 = 200 + radius * Math.sin(endAngle);

    return `M 200 200 L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;
  };

  // Calculates centered text placement for each segment.
  const getTextPosition = (
    index: number,
  ): { x: number; y: number; textRotation: number } => {
    const angle =
      (index * segmentAngle + segmentAngle / 2 - 90) * (Math.PI / 180);
    const radius = 120;
    const x = 200 + radius * Math.cos(angle);
    const y = 200 + radius * Math.sin(angle);
    const textRotation = index * segmentAngle + segmentAngle / 2;

    return { x, y, textRotation };
  };

  return (
    <div className="relative w-full max-w-[400px] aspect-square mx-auto">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-2 z-20">
        <div className="w-0 h-0 border-l-[20px] border-l-transparent border-r-[20px] border-r-transparent border-t-[30px] border-t-red-500 drop-shadow-lg" />
      </div>

      <div className="absolute inset-0 rounded-full bg-white shadow-2xl" />

      <motion.div
        className="relative w-full h-full"
        animate={{ rotate: rotation }}
        transition={{
          duration: isSpinning ? 4 : 0,
          ease: [0.22, 1, 0.36, 1],
        }}
        style={{ transformOrigin: "center center" }}
      >
        <svg
          viewBox="0 0 400 400"
          className="w-full h-full rounded-full overflow-hidden"
        >
          {prizes.map((prize, index) => {
            const textPosition = getTextPosition(index);

            return (
              <g key={prize.id}>
                <path
                  d={createSegmentPath(index)}
                  fill={prize.color}
                  stroke="#ffffff"
                  strokeWidth="3"
                />

                <text
                  x={textPosition.x}
                  y={textPosition.y}
                  fill="#1a1a1a"
                  fontSize="16"
                  fontWeight="bold"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${textPosition.textRotation}, ${textPosition.x}, ${textPosition.y})`}
                >
                  {prize.label}
                </text>
              </g>
            );
          })}

          <circle
            cx="200"
            cy="200"
            r="40"
            fill="url(#centerGradient)"
            stroke="#ffffff"
            strokeWidth="4"
          />

          <defs>
            <radialGradient id="centerGradient">
              <stop offset="0%" stopColor="#374151" />
              <stop offset="100%" stopColor="#1f2937" />
            </radialGradient>
          </defs>
        </svg>
      </motion.div>
    </div>
  );
}

// Modal component that reveals the won prize.
export function PrizeReveal({
  prize,
  onPlayAgain,
  showPlayAgain,
}: {
  prize: SpinPrize | null;
  onPlayAgain: () => void;
  showPlayAgain: boolean;
}) {
  return (
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.5, opacity: 0 }}
        transition={{
          type: "spring",
          damping: 20,
          stiffness: 300,
        }}
        className="bg-white rounded-3xl shadow-2xl p-8 sm:p-12 max-w-md w-full text-center"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
          className="text-6xl sm:text-7xl mb-6"
        >
          <PrizeIcon prize={prize} />
        </motion.div>

        <div className="text-3xl sm:text-4xl md:text-3xl font-extrabold mb-8 bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-pink-600">
          {prize?.message}
        </div>

        {showPlayAgain && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onPlayAgain}
            className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-8 py-3 rounded-full font-bold text-lg shadow-lg hover:shadow-xl transition-shadow cursor-pointer"
          >
            Play Again
          </motion.button>
        )}
      </motion.div>
  );
}

//* Start game modal component
export function StartGameModal({ onClick }: { onClick: () => void }) {
  return (
    <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-3 z-100">
      <div className="bg-white rounded-xl p-8 shadow-2xl max-w-md w-full mx-4">
        <div className="text-center">
          <h1 className="text-3xl! font-bold! text-gray-700 mb-4!">
            Spin & Win
          </h1>
          <p className="text-gray-600 mb-6! text-lg!">
            Spin now and win amazing prizes. You have 3
            game credits.
          </p>
          <button
            onClick={onClick}
            className="bg-black! hover:bg-gray-800! text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200 flex items-center gap-2 mx-auto cursor-pointer"
          >
            <Play size={20} />
            Start Game
          </button>
        </div>
      </div>
    </div>
  );
}