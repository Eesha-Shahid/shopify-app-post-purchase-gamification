import { DevTools, Tolgee, type TreeTranslationsData } from "@tolgee/react";
import { FormatIcu } from "@tolgee/format-icu";

export const DEFAULT_LANGUAGE = "en";

// Every locales/<lang>.json is bundled; `npm run i18n:pull` replaces that folder with Tolgee's current languages.
const translationFiles = import.meta.glob<TreeTranslationsData>("./locales/*.json", {
  import: "default",
});

const staticData = Object.fromEntries(
  Object.entries(translationFiles).map(([path, load]) => [
    path.replace(/^\.\/locales\/(.+)\.json$/, "$1"),
    load,
  ]),
);

const availableLanguages = Object.keys(staticData);

// Live mode (API key in .env.local, dev server only) loads languages straight from Tolgee,
// so any ?loc= is accepted even before its file has been pulled. The DEV check keeps the
// key out of production builds, which Vite would otherwise fill from .env.local too.
const apiKey = import.meta.env.DEV
  ? import.meta.env.VITE_APP_TOLGEE_API_KEY
  : undefined;
const apiUrl = import.meta.env.DEV
  ? import.meta.env.VITE_APP_TOLGEE_API_URL
  : undefined;

// "it-IT" or "it_IT" -> "it" when only "it" is available.
const matchLanguage = (candidate: string | null | undefined) => {
  if (!candidate) return null;
  const tag = candidate.trim().replace("_", "-");
  const exact = availableLanguages.find(
    (lang) => lang.toLowerCase() === tag.toLowerCase(),
  );
  if (exact) return exact;
  const base = tag.split("-")[0].toLowerCase();
  const baseMatch = availableLanguages.find((lang) => lang.toLowerCase() === base);
  if (baseMatch) return baseMatch;
  return apiKey ? tag : null;
};

// Language order: ?loc=<code> on the link (manual override, e.g. for testing), then the
// shop's language from Settings (applied once the game data arrives), then English.
const urlLanguage = matchLanguage(
  new URLSearchParams(window.location.search).get("loc"),
);

const language = urlLanguage ?? DEFAULT_LANGUAGE;
document.documentElement.lang = language;

// On the dev server with an API key, translations load live from Tolgee and Alt+click on
// any text opens the in-context editor. Production builds use only the bundled files.
export const tolgee = Tolgee()
  .use(DevTools())
  .use(FormatIcu())
  .init({
    language,
    fallbackLanguage: DEFAULT_LANGUAGE,
    availableLanguages: apiKey ? undefined : availableLanguages,
    staticData,
    apiUrl,
    apiKey,
  });

// Switch to the language the merchant chose in Settings, unless the link sets ?loc=.
export const applyShopLanguage = async (shopLanguage?: string | null) => {
  if (urlLanguage) return;
  const match = matchLanguage(shopLanguage);
  if (!match || match === tolgee.getLanguage()) return;
  await tolgee.changeLanguage(match);
  document.documentElement.lang = match;
};

// For code outside React components (stores, helpers).
export const t = (key: string, params?: Record<string, string | number>) =>
  tolgee.t(key, params);
