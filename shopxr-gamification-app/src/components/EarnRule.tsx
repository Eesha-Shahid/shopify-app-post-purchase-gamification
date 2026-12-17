import type React from "react";
import { T, useTolgee } from "@tolgee/react";
import type { IWidgetSettings } from "@src/types";

interface IEarnRule {
  widgetSettings: IWidgetSettings | null;
  className?: string;
  style?: React.CSSProperties;
}

// Amount in the store's currency, written the way the game's language does, e.g. "$50" or "50 €".
const formatMoney = (amount: number, currency: string | null | undefined, language: string) => {
  // Unknown currency: show just the number rather than guess a symbol.
  if (!currency) return String(amount);
  try {
    return new Intl.NumberFormat(language, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      ...(Number.isInteger(amount) ? { minimumFractionDigits: 0 } : {}),
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
};

// "For every $X spent [on <products>], you'll earn 1 Game Credit…" shown in every game's prizes popup.
const EarnRule: React.FC<IEarnRule> = ({ widgetSettings, className, style }) => {
  const language = useTolgee(["language"]).getLanguage() ?? "en";
  const scoped = widgetSettings?.scopedResources ?? [];
  const products =
    widgetSettings?.scopeType === "SPECIFIC" && scoped.length > 0
      ? scoped
          .map((r) =>
            r.variantTitles?.length
              ? `${r.title} (${r.variantTitles.join(", ")})`
              : r.title,
          )
          .join(", ")
      : null;

  return (
    <span className={className} style={style}>
      <T
        keyName={products ? "prizesModal.earnRuleScoped" : "prizesModal.earnRule"}
        params={{
          amount: widgetSettings
            ? formatMoney(Number(widgetSettings.creditPerAmount), widgetSettings.currency, language)
            : "",
          products: products ?? "",
          b: (content: React.ReactNode) => <strong>{content}</strong>,
        }}
      />
    </span>
  );
};

export default EarnRule;
