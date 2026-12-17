import { ALL_COUNTRIES } from "app/constants/countries";
import { ICountry } from "app/definitions/types";

export function useShopCountries(): ICountry[] {
  return ALL_COUNTRIES;
}