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
  discountCode: string | null;
}

export interface IFreeProductPrize extends IBasePrize {
  type: number;
  products: number[] | null;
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
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  gameType: number;
  gameCredit: number | null;
  prizes: IPrize[];
}
