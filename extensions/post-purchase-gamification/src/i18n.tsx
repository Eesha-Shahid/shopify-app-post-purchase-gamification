import type { ComponentChildren } from "preact";
import en from "../../../i18n/locales/en.json";
import { AREAS, flattenMessages, pickMessages } from "../../../i18n/areas.js";
import { formatParts, formatText } from "../../../i18n/format.js";

// Texts come from the app server in the shop's language (Settings > Language), together with
// the data each block fetches. English is built in for the editor preview and error states.
export interface CheckoutI18n {
  language: string;
  messages: Record<string, string>;
}

type Part = string | { tag: string; children: Part[] };

const ENGLISH: Record<string, string> = pickMessages(flattenMessages(en), AREAS.checkout);

const renderParts = (parts: Part[]): ComponentChildren =>
  parts.map((part) =>
    typeof part === "string" ? (
      part
    ) : part.tag === "b" ? (
      <s-text type="strong">{renderParts(part.children)}</s-text>
    ) : (
      renderParts(part.children)
    ),
  );

export function createTranslator(i18n?: CheckoutI18n | null) {
  const language = i18n?.language ?? "en";
  const messages = { ...ENGLISH, ...(i18n?.messages ?? {}) };
  const message = (key: string) => messages[key] ?? key;

  return {
    language,
    /** Plain text, e.g. for button labels and alt text. */
    text: (key: string, params: Record<string, unknown> = {}) =>
      formatText(message(key), params, language),
    /** Text with <b>…</b> rendered as strong text. */
    rich: (key: string, params: Record<string, unknown> = {}) =>
      renderParts(formatParts(message(key), params, language) as Part[]),
  };
}
