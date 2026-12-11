import db from "app/db.server";
import { MESSAGES } from "i18n/messages";
import { LANGUAGES } from "i18n/languages";
import { AREAS, flattenMessages, pickMessages } from "i18n/areas.js";
import { formatText } from "i18n/format.js";

// Server side of customer-facing translations (checkout extension, storefront widgets, emails).
// Texts come from i18n/locales (pulled from Tolgee); the game app has its own copy.

export const DEFAULT_LANGUAGE = "en";

export type I18nArea = keyof typeof AREAS;

const flatByLanguage: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries(MESSAGES).map(([lang, tree]) => [lang, flattenMessages(tree)]),
);

export const isSupportedLanguage = (language: unknown): language is string =>
  typeof language === "string" && (LANGUAGES as readonly string[]).includes(language);

/** The language the merchant chose in Settings (English if unset or no longer available). */
export async function getShopLanguage(shop: string): Promise<string> {
  const settings = await db.widgetSettings.findFirst({
    where: { shop },
    select: { language: true },
  });
  return isSupportedLanguage(settings?.language) ? settings.language : DEFAULT_LANGUAGE;
}

/** One area's messages in `language`, with English filling any missing key. */
export function getAreaMessages(language: string, area: I18nArea): Record<string, string> {
  const english = pickMessages(flatByLanguage[DEFAULT_LANGUAGE] ?? {}, AREAS[area]);
  const translated = pickMessages(flatByLanguage[language] ?? {}, AREAS[area]);
  return { ...english, ...translated };
}

/** What the checkout extension and storefront widgets receive: { language, messages }. */
export async function getShopAreaMessages(shop: string, area: I18nArea) {
  const language = await getShopLanguage(shop);
  return { language, messages: getAreaMessages(language, area) };
}

/** Plain-text translation for server-rendered content such as emails. */
export function translate(
  language: string,
  key: string,
  params: Record<string, unknown> = {},
): string {
  const message =
    flatByLanguage[language]?.[key] ?? flatByLanguage[DEFAULT_LANGUAGE]?.[key] ?? key;
  return formatText(message, params, language);
}
