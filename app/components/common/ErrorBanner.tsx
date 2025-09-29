import { Banner } from "@shopify/polaris";
import { ToneValue } from "app/constants/enums";
import { ErrorBannerProps } from "./types";

const ErrorBanner = (props: ErrorBannerProps) => {
  if (!props.visible) return null;

  return (
    <Banner
      title="Error"
      onDismiss={() => props.onDismiss({ content: null, visible: false })}
      tone={ToneValue.Critical}
    >
      <p>{props.content}</p>
    </Banner>
  )
}

export default ErrorBanner;