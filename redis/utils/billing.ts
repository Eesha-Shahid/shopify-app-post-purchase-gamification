export const SUBSCRIPTION_CHECK_TTL_MS = 5 * 60 * 1000;
const APP_EVENTS_API_VERSION = "2026-10";
export const APP_EVENTS_BASE_URL = `https://api.shopify.com/app/${APP_EVENTS_API_VERSION}/events`;
export const APP_EVENTS_TOKEN_TTL_MS = 55 * 60 * 1000;

// The usage meter's per-unit rate configured in Partner Dashboard
export const USAGE_FEE_RATE = 0.019;