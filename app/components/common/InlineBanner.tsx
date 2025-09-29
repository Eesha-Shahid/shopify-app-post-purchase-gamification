
import type { IconSource } from "@shopify/polaris";
import { BlockStack, ExceptionList } from "@shopify/polaris";
import { AlertCircleIcon, AlertDiamondIcon, AlertTriangleIcon } from "@shopify/polaris-icons";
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
  let backgroundColor: string;
  let icon: IconSource;
  if (tone === ToneValue.Critical) {
    backgroundColor = '#fce3e6'
    icon= AlertDiamondIcon
  }
  else if (tone === ToneValue.Warning) {
    backgroundColor = '#fff1e3'
    icon = AlertTriangleIcon
  }
  else {
    backgroundColor = '#eaf4ff'
    icon = AlertCircleIcon
  }
  return (
    <>
    {tone === ToneValue.Info 
    ? <span
        style={{
          backgroundColor: '#eaf4ff',
          color: '#2c5d79',
          padding: "10px",
          borderRadius: "8px",
        }}
      >
        {children}
      </span>
    : <BlockStack gap="400">
      <span
        style={{
          backgroundColor,
          padding: "10px",
          borderRadius: "8px",
        }}
      >
        <ExceptionList
          items={[
            {
              icon,
              status: tone,
              title: message,
            },
          ]}
        />
        {children}
      </span>
    </BlockStack>
     }
    </>
  );
};

export default InlineBanner;
