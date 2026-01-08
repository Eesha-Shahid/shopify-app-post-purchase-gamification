import { PageSize, ButtonVariant, ToneValue } from "app/constants/enums";
import { Typography } from "..";

interface PageAction {
  content: string;
  accessibilityLabel: string;
  onClick?: () => void;
  href?: string;
  tone?: "auto" | "neutral" | "critical";
  loading?: boolean;
  commandFor?: string;
  command?: "--auto" | "--show" | "--hide" | "--toggle" | "--copy";
}

interface PageLayoutProps {
  title: string;
  primaryAction?: PageAction;
  secondaryAction?: PageAction | PageAction[]; 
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
  const secondaryActionsArray = Array.isArray(secondaryAction)
    ? secondaryAction
    : secondaryAction
    ? [secondaryAction]
    : [];
    
  return (
    <s-page heading={title} inlineSize={PageSize.Large}>
      <s-stack rowGap="base">
        {/* Header */}
        <s-stack
          direction="inline"
          justifyContent="space-between"
          alignItems="center"
        >
          <Typography text={title} size='large' />

          {/* Actions */}
          {actionsRender ? (
            actionsRender
          ) : (
            <s-stack direction="inline" columnGap="small">
              {secondaryActionsArray.map((action, idx) => (
                <s-button
                  key={idx}
                  href={action.href}
                  commandFor={action.commandFor}
                  command={action.command}
                  tone={action.tone ?? "neutral"}
                  onClick={() => action.onClick?.()}
                  accessibilityLabel={action.accessibilityLabel}
                  loading={action.loading}
                  variant={
                    action.tone === "critical"
                      ? ButtonVariant.Primary
                      : ButtonVariant.Secondary
                  }
                >
                  {action.content}
                </s-button>
              ))}

              {primaryAction && (
                <s-button
                  href={primaryAction.href}
                  onClick={() => primaryAction.onClick?.()}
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
