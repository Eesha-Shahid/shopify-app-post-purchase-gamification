import { ToneValue } from "app/constants/enums";

type InlineBannerProps = {
  message?: string;
  tone?: ToneValue.Critical | ToneValue.Warning | ToneValue.Info;
  children?: React.ReactNode;
};

const InlineBanner = ({
  message,
  tone,
  children
}: InlineBannerProps) => {
  return (
    <s-banner heading="Information" tone={tone}>
      {message}
    </s-banner>
  );
};

export default InlineBanner;
