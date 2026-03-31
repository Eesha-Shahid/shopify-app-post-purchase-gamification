import { ButtonVariant } from "app/constants/enums";
import { Typography } from "app/components";

interface SectionLayoutProps {
  title?: string;
  children: React.ReactNode;
  onBack?: () => void;
}

const SectionLayout = ({ title, children, onBack }: SectionLayoutProps) => {

  const renderOnBack = () => (
    <s-button
      onClick={onBack}
      variant={ButtonVariant.Tertiary}
      icon="arrow-left"
      accessibilityLabel="Back button"
    />
  )

  return (
    <s-stack rowGap="large-200">
      {title ?
        (onBack ? (
          <s-stack direction="inline" alignItems="center" columnGap="small">
            {renderOnBack()}
            <Typography type="heading" text={title} size='base' />
          </s-stack>
        ) : (
          <Typography type="heading" text={title} size='base' />
        ))
      : (onBack && renderOnBack())}
      <s-box
        padding="large-200"
        background="base"
        borderRadius='large'
        borderWidth="base"
        borderColor="base"
      >
        <s-stack rowGap="large-400">{children}</s-stack>
      </s-box>
    </s-stack>
  );
};

export default SectionLayout;
