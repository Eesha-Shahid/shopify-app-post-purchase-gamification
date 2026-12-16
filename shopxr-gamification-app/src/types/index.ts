import type { ScreenPosition } from "@src/constants/enums";

export interface CustomFile {
  id: string | null;
  url: File | string | null;
}
export interface IBasePrize {
  id: number;
  name: string;
  message?: string;
  imageFile: CustomFile | null;
}

export interface ICouponPrize extends IBasePrize {
  type: number;
  discountCode: string | null;
}

export interface IOtherPrize extends IBasePrize {
  type: number;
}

export type IPrize =
  | ICouponPrize
  | IOtherPrize
export interface IWidgetSettings {
  creditPerAmount: number,
  currency?: string | null; // the store's currency, which creditPerAmount is in
  scopeType?: "ALL" | "SPECIFIC";
  scopedResources?: { title: string; variantTitles?: string[] }[] | null;
  iconDisplay: boolean;
  iconBg: string;
  iconColor: string;
  position: ScreenPosition;
  verticalPosVal: number;
  horizontalPosVal: number;
  language?: string;
}

export interface IGameVisuals {
  backgroundImage: CustomFile | null;
  backgroundImageMobile: CustomFile | null;
  giftBoxClosedImage: CustomFile | null;
  giftBoxOpenImage: CustomFile | null;

  textFont: string | null;
  buttonTextFont: string | null;

  congratsMessageColorEnabled: boolean;
  congratsMessageColor: string | null;

  playAgainTextColorEnabled: boolean;
  playAgainTextColor: string | null;

  playAgainButtonColorEnabled: boolean;
  playAgainButtonColor: string | null;

  playAgainButtonBorderColorEnabled: boolean;
  playAgainButtonBorderColor: string | null;
}