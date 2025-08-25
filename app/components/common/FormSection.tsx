import { BlockStack, Card, Text } from "@shopify/polaris";
import { Typography } from "app/components";
import { FormSectionProps } from "./types";

const FormSection = (props: FormSectionProps) => (
  <BlockStack gap={props.gap ?? '500'}>
    {props.title && 
      <Typography type='title' text={props.title} />
    }
    <Card padding={props.padding ?? '800'} roundedAbove="sm">
      {props.children}
    </Card>
  </BlockStack>
)

export default FormSection;