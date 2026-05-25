import { IPrize } from "app/definitions/types";
import { SpinPrize } from "./types";
import { getPrizeMessage } from "app/utils/game";

// Ensures a safe, valid wheel size even if config values are changed.
const getSafePrizeCount = (prizePool: number) => {
  if (!Number.isInteger(prizePool) || prizePool < 1) {
    return 1;
  }

  return Math.min(prizePool);
};

const generateWheelColor = (
  index: number,
  total: number,
): string => {
  const hue = (index * 360) / total;

  return `hsl(${hue}, 75%, 60%)`;
};

// Active prize set rendered in the game.
export const SPIN_PRIZES = (prizes: IPrize[]) => {
  const safePrizeCount = getSafePrizeCount(prizes.length);
  const prizePool = prizes.slice(0, safePrizeCount)
    .map((prize, index) => {
        let icon: string | null = null;
        let iconImage: string | null = null;
        switch (prize.type) {
          case 1: iconImage = "/game_assets/scratch/coupon.png"; break;
          case 2: icon = "\u{1F381}"; break;
          case 3: icon = "\u{1F389}"; break;
          case 4: icon = "\u{1F389}"; break;
        }
        return {
        ...prize,
        icon, 
        iconImage,
        label: `${icon ? `${icon} ` : ""}${prize.name}`,
        message: getPrizeMessage(prize),
        color: generateWheelColor(index, safePrizeCount),
        image: prize.imageFile?.url instanceof File
          ? window.URL.createObjectURL(prize.imageFile.url)
          : (prize.imageFile?.url as string | null),
        }
      },
    ) as SpinPrize[];
  console.log({ prizes, prizePool })
  return prizePool;
}
