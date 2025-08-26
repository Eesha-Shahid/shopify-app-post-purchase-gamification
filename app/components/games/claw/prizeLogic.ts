export type Rarity = "common" | "uncommon" | "rare" | "legendary";

export interface Prize {
  name: string;
  icon: string;
  probability: number;
  rarity: Rarity;
}

export const prizes: Prize[] = [
  { name: "Gold Coin", icon: "💰", probability: 0.2, rarity: "rare" },
  { name: "Diamond", icon: "💎", probability: 0.05, rarity: "legendary" },
  { name: "Teddy Bear", icon: "🧸", probability: 0.15, rarity: "uncommon" },
  { name: "Sticker", icon: "🏷️", probability: 0.3, rarity: "common" },
  { name: "Candy", icon: "🍬", probability: 0.3, rarity: "common" },
];

export function getRandomPrize(): Prize {
  const total = prizes.reduce((sum, p) => sum + p.probability, 0);
  const rand = Math.random() * total;
  let cumulative = 0;
  for (const prize of prizes) {
    cumulative += prize.probability;
    if (rand < cumulative) return prize;
  }
  return prizes[0];
}
