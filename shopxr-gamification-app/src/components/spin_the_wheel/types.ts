import type { ComponentType, SVGProps } from "react";
import { SPIN_PRIZES } from "./spinConfig";

type EmojiPrize = {
  iconType: "emoji";
  icon: string;
};

type ImagePrize = {
  iconType: "image";
  icon: string;
};

type ComponentPrize = {
  iconType: "component";
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export type IPrizePool = {
  id: string;
  name: string;
  color: string;
} & (EmojiPrize | ImagePrize | ComponentPrize);

export type SpinPrize = IPrizePool & {
  displayLabel: string;
};

export interface SpinContextType {
  prizes: typeof SPIN_PRIZES;
  credits: number;
  rotation: number;
  isSpinning: boolean;
  showModal: boolean;
  currentPrize: SpinPrize | null;
  handleSpin: () => void;
  handlePlayAgain: () => void;
}