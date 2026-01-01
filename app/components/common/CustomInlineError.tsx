import { ToneValue } from "app/constants/enums";
import { CustomInlineErrorProps } from "./types";

const CustomInlineError = ({ error }: CustomInlineErrorProps) => {
  if (!error) return null;
  return (
    <s-stack direction="inline">
      <s-icon tone={ToneValue.Critical} type="alert-circle"></s-icon>
      <s-text tone={ToneValue.Critical}>{error}</s-text>
    </s-stack>
  );
};

export default CustomInlineError;
