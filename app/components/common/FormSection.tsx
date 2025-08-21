import { BlockStack, Card, Text } from "@shopify/polaris";
import { ResponsiveProp } from "@shopify/polaris/build/ts/src/utilities/css";
import { SpaceScale } from "node_modules/@shopify/polaris-tokens/dist/types/src";
import { Typography } from "app/components";

type FormSectionProps = {
  title?: string;
  children: React.ReactNode;
  gap?: ResponsiveProp<SpaceScale>;
  padding?: ResponsiveProp<SpaceScale>
}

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