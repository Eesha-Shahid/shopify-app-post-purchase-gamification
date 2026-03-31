import { ButtonVariant } from "app/constants/enums";
import { FC, ReactNode } from "react";
import { Typography } from "app/components";

interface WelcomeMessageProps {
  title: string;
  subtitle: string;
  message: ReactNode;
  btnText: string;
  onBtnClick: () => void;
}

const WelcomeMessage: FC<WelcomeMessageProps> = ({
  title,
  subtitle,
  message,
  btnText,
  onBtnClick,
}) => {
  return (
    <div style={{ marginBlock: "1rem" }}>
      <s-stack alignItems="center" gap="large-400 base">
        <Typography type="heading" text={title} size='lg' />
        <s-stack alignItems="center" gap="base">
          <s-text>{subtitle}</s-text>
          <s-text>{message}</s-text>
        </s-stack>
        <s-button
          variant={ButtonVariant.Primary}
          onClick={onBtnClick || (() => alert("Button Clicked"))}
        >
          {btnText}
        </s-button>
      </s-stack>
    </div>
  );
};

export default WelcomeMessage;
