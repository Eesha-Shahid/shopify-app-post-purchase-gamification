import { PageSize, ButtonVariant, ToneValue } from "app/constants/enums";

interface PageAction {
  content: string;
  accessibilityLabel: string;
  onClick?: () => void;
  href?: string;
  tone?: "auto" | "neutral" | "critical";
  loading?: boolean;
  commandFor?: string;
}

interface PageLayoutProps {
  title: string;
  primaryAction?: PageAction;
  secondaryAction?: PageAction;
  actionsRender?: React.ReactNode;
  children: React.ReactNode;
}

const PageLayout = ({
  title,
  primaryAction,
  secondaryAction,
  actionsRender,
  children,
}: PageLayoutProps) => {
  return (
    <s-page heading={title} inlineSize={PageSize.Large}>
      <s-stack rowGap="base">
        {/* Header */}
        <s-stack
          direction="inline"
          justifyContent="space-between"
          alignItems="center"
        >
          <text style={{ fontSize: "1.25rem", fontWeight: 400 }}>{title}</text>

          {/* Actions */}
          {actionsRender ? (
            actionsRender
          ) : (
            <s-stack direction="inline" columnGap="small">
              {secondaryAction && (
                <s-button
                  href={secondaryAction.href}
                  commandFor={secondaryAction.commandFor}
                  tone={secondaryAction.tone ?? "neutral"}
                  onClick={() => {
                    console.log(`clicked ${secondaryAction.content}`);
                    secondaryAction.onClick?.();
                  }}
                  accessibilityLabel={secondaryAction.accessibilityLabel}
                  loading={secondaryAction.loading}
                  variant={
                    secondaryAction.tone === "critical"
                      ? ButtonVariant.Primary
                      : ButtonVariant.Secondary
                  }
                >
                  {secondaryAction.content}
                </s-button>
              )}

              {primaryAction && (
                <s-button
                  href={primaryAction.href}
                  onClick={() => {
                    console.log(`clicked ${primaryAction.content}`);
                    primaryAction.onClick?.();
                  }}
                  accessibilityLabel={primaryAction.accessibilityLabel}
                  loading={primaryAction.loading}
                  variant={ButtonVariant.Primary}
                >
                  {primaryAction.content}
                </s-button>
              )}
            </s-stack>
          )}
        </s-stack>

        {/* Page Content */}
        {children}
      </s-stack>
    </s-page>
  );
};

export default PageLayout;
