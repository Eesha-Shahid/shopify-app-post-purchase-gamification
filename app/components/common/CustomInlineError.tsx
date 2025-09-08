import { ExceptionList } from "@shopify/polaris";
import { AlertCircleIcon } from "@shopify/polaris-icons";
import { ToneValue } from "app/constants/enums";
import { CustomInlineErrorProps } from "./types";

const CustomInlineError = ({ error }: CustomInlineErrorProps) => {
  if (!error) return null;
  return (
    <ExceptionList
      items={[
        {
          icon: AlertCircleIcon,
          status: ToneValue.Critical,
          title: error,
        },
      ]}
    />
  )
}

export default CustomInlineError;