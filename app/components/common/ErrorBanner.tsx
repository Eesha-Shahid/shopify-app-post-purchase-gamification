import { ToneValue } from "app/constants/enums";
import { ErrorBannerProps } from "./types";

const ErrorBanner = (props: ErrorBannerProps) => {
  if (!props.visible) return null;

  return (
    <s-banner
      heading="Error"
      tone={ToneValue.Critical}
      onDismiss={() => props.onDismiss({ content: null, visible: false })}
    >
      {props.content}
    </s-banner>
  );
};

export default ErrorBanner;
