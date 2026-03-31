import { PageSize, ButtonVariant } from "app/constants/enums";
import { Typography } from "app/components";
import { PageLayoutProps, PageAction } from "./types";

const PageLayout = ({
  title,
  primaryAction,
  secondaryAction,
  actionsRender,
  children,
  showFooterPrimaryAction,
}: PageLayoutProps) => {
  const secondaryActionsArray = Array.isArray(secondaryAction)
    ? secondaryAction
    : secondaryAction
      ? [secondaryAction]
      : [];

  const criticalSecondaryActions = secondaryActionsArray.filter(
    (action) => action.tone === "critical"
  );

  const renderPrimaryAction = () => {
    return (
      primaryAction && (
        <s-button
          href={primaryAction.href}
          onClick={() => primaryAction.onClick?.()}
          accessibilityLabel={primaryAction.accessibilityLabel}
          loading={primaryAction.loading}
          variant={ButtonVariant.Primary}
          disabled={primaryAction.disabled}
        >
          {primaryAction.content}
        </s-button>
      )
    );
  };

  const renderSecondaryButton = (action: PageAction, idx: number) => (
    <s-button
      key={idx}
      href={action.href}
      commandFor={action.commandFor}
      command={action.command}
      tone={action.tone ?? "neutral"}
      onClick={() => action.onClick?.()}
      accessibilityLabel={action.accessibilityLabel}
      loading={action.loading}
      disabled={action.disabled}
      variant={
        action.tone === "critical"
          ? ButtonVariant.Primary
          : ButtonVariant.Secondary
      }
    >
      {action.content}
    </s-button>
  );


  return (
    <s-page heading={title} inlineSize={PageSize.Large}>
      <s-stack rowGap="base" paddingBlockEnd="large-500">
        {/* Header */}
        <s-stack
          direction="inline"
          justifyContent="space-between"
          alignItems="center"
        >
          {title && <Typography type="heading" text={title} size="lg" />}

          {/* Actions */}
          {actionsRender ? (
            actionsRender
          ) : (
            <s-stack direction="inline" columnGap="small">
              {secondaryActionsArray.map(renderSecondaryButton)}
              {renderPrimaryAction()}
            </s-stack>
          )}
        </s-stack>

        {/* Page Content */}
        {children}

        {/* Footer */}
        {showFooterPrimaryAction && primaryAction && (
          <s-stack
            direction="inline"
            justifyContent="end"
            columnGap="small"
            paddingBlockStart="large-400"
          >
            {criticalSecondaryActions.map(renderSecondaryButton)}
            {renderPrimaryAction()}
          </s-stack>
        )}
      </s-stack>
    </s-page>
  );
};

export default PageLayout;
