import { IPrizePool, SpinPrize } from "./types";

// iconType supports: 'emoji', 'image', and 'component'.
export const PRIZE_POOL: IPrizePool[] = [
  {
    id: "free-shipping",
    name: "Free Shipping",
    iconType: "emoji",
    icon: "\u{1F381}",
    color: "#FF6B6B",
  },
  {
    id: "ten-off",
    name: "10% Off",
    iconType: "emoji",
    icon: "\u{1F48E}",
    color: "#4ECDC4",
  },
  {
    id: "free-gift",
    name: "Free Gift",
    iconType: "emoji",
    icon: "\u{1F389}",
    color: "#FFE66D",
  },
  {
    id: "twenty-off",
    name: "20% Off",
    iconType: "emoji",
    icon: "\u2B50",
    color: "#A8E6CF",
  },
  {
    id: "mystery-prize",
    name: "Mystery Prize",
    iconType: "emoji",
    icon: "\u{1F3C6}",
    color: "#C7CEEA",
  },
];

// Ensures a safe, valid wheel size even if config values are changed.
const getSafePrizeCount = () => {
  if (!Number.isInteger(PRIZE_POOL.length) || PRIZE_POOL.length < 1) {
    return 1;
  }

  return Math.min(PRIZE_POOL.length);
};

// Active prize set rendered in the game.
export const SPIN_PRIZES = PRIZE_POOL.slice(0, getSafePrizeCount()).map(
  (prize) => ({
    ...prize,
    displayLabel: `${prize.iconType === "emoji" ? `${prize.icon} ` : ""}${prize.name}`,
  }),
) as SpinPrize[];
