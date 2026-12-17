import { ICountry } from "app/definitions/types";

// TODO: replace with a real source — Shopify's REST /countries.json via
// an authenticated proxy route, or a bundled static ISO-3166 list.
// Isolating it here means swapping the data source later touches one
// file, not every place a country list is needed.
const STATIC_FALLBACK_COUNTRIES: ICountry[] = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "PK", name: "Pakistan" },
];

export function useShopCountries(): ICountry[] {
  return STATIC_FALLBACK_COUNTRIES;
}