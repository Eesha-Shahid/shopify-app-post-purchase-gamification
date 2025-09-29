import { BlockStack, Card, Select } from "@shopify/polaris";
import { Typography } from "app/components";
import { CustomSelectProps } from "./types";

const CustomSelect = (props: CustomSelectProps) => {
  const hasOptions = props.options && props.options.length > 0;

  const renderSelector = () => (
    <BlockStack gap="500">
      <Select
        label={props.label}
        labelInline={props.labelInline}
        options={
          hasOptions
            ? props.options
            : [{ label: "No options available", value: "" }]
        }
        value={hasOptions ? props.currentValue : ""}
        onChange={(value) =>
          hasOptions ? props.onChange(value.toLowerCase()) : undefined
        }
        error={props.error}
        disabled={!hasOptions}
      />
      {props.subtitle && <Typography type="subtitle" text={props.subtitle} />}
    </BlockStack>
  );

  return props.insideCard ? (
    <Card padding="800" roundedAbove="sm">
      {renderSelector()}
    </Card>
  ) : (
    renderSelector()
  );
};

export default CustomSelect;
