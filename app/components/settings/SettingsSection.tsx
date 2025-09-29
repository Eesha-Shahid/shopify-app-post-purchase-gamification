import { BlockStack, Box, Card, Text } from "@shopify/polaris";
import { ReactNode } from "react";

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
}

const SettingsSection = ({ title, children }: SettingsSectionProps) => {
  return (
    <Box paddingBlock="800" paddingInlineStart="400" paddingInlineEnd="600">
      <Box paddingBlockEnd="600">
        <Text variant="headingLg" as="h2" fontWeight="regular">
          {title}
        </Text>
      </Box>
      <Card padding="600">
        <BlockStack gap="800">{children}</BlockStack>
      </Card>
    </Box>
  );
};

export default SettingsSection;
