import type React from "react";
import { T } from "@tolgee/react";
import type { IWidgetSettings } from "@src/types";

interface IEarnRule {
  widgetSettings: IWidgetSettings | null;
  className?: string;
  style?: React.CSSProperties;
}

// "For every $X spent [on <products>], you'll earn 1 Game Credit…" shown in every game's prizes popup.
const EarnRule: React.FC<IEarnRule> = ({ widgetSettings, className, style }) => {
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
          amount: `$${widgetSettings?.creditPerAmount ?? ""}`,
          products: products ?? "",
          b: (content: React.ReactNode) => <strong>{content}</strong>,
        }}
      />
    </span>
  );
};

export default EarnRule;
