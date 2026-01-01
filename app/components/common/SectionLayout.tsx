import { ButtonVariant } from "app/constants/enums";

interface SectionLayoutProps {
  title?: string;
  children: React.ReactNode;
  onBack?: string;
}

const SectionLayout = ({ title, children, onBack }: SectionLayoutProps) => {
  return (
    <s-stack rowGap="large-200">
      {title &&
        (onBack ? (
          <s-stack direction="inline" alignItems="center" columnGap="small">
            <s-button
              href={onBack}
              variant={ButtonVariant.Tertiary}
              icon="arrow-left"
              accessibilityLabel="Back button"
            />
            <text style={{ fontSize: "1.2rem", fontWeight: "400" }}>
              {title}
            </text>
          </s-stack>
        ) : (
          <text style={{ fontSize: "1.2rem", fontWeight: "400" }}>{title}</text>
        ))}
      <s-box
        padding="large-200"
        background="base"
        borderRadius="base"
        borderWidth="base"
        borderColor="base"
      >
        <s-stack rowGap="large-200">{children}</s-stack>
      </s-box>
    </s-stack>
  );
};

export default SectionLayout;
