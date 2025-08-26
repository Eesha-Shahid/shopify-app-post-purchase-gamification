export interface IProduct {
  id: number;
  title: string;
  url: string | null;
}

export interface CustomFile {
  id: string | null;
  url: File | string | null;
}

export interface IWinningProbability {
  mode: number;
  value: number | null;
}

export interface IBasePrize {
  id: number;
  name: string;
  message?: string;
  winningProbability: IWinningProbability;
  imageFile: CustomFile | null;
}

export interface ICouponPrize extends IBasePrize {
  type: number;
  discountCode: string;
}

export interface IFreeProductPrize extends IBasePrize {
  type: number;
  products: number[];
}

export interface ICustomPrize extends IBasePrize {
  type: number;
}

export interface INoPrize extends IBasePrize {
  type: number;
}

export type IPrize =
  | ICouponPrize
  | IFreeProductPrize
  | ICustomPrize
  | INoPrize;

export interface IGamificationCampaign {
  id: number;
  name: string;
  status: number;
  start: string | null;
  end: string | null;
  startDate: string | null;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
  gameType: number;
  gameCredit: number | null;
  prizes: IPrize[];
}
