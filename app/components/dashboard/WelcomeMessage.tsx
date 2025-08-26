import { BlockStack, Box, Button, Layout, Text } from "@shopify/polaris";
import React, { FC, ReactNode } from "react";

interface WelcomeMessageProps {
  title: string;
  subtitle: string;
  message: ReactNode;
  btnText: string;
  onBtnClick: () => void;
}

const WelcomeMessage: FC<WelcomeMessageProps> = ({
  title,
  subtitle,
  message,
  btnText,
  onBtnClick,
}) => {
  return (
    <Layout.Section>
      <Box paddingBlockStart="2000">
        <BlockStack gap="800" inlineAlign="center" align="center">
          <Text variant="headingXl" as="h2" fontWeight="medium">
            {title}
          </Text>

          <BlockStack gap="400" inlineAlign="center">
            <Text variant="bodyLg" as="p">
              {subtitle}
            </Text>
            <Text variant="bodyLg" as="p" alignment="center">
              {message}
            </Text>
          </BlockStack>

          <Button
            variant="primary"
            size="large"
            onClick={onBtnClick || (() => alert("Button Clicked"))}
          >
            {btnText}
          </Button>
        </BlockStack>
      </Box>
    </Layout.Section>
  );
};

export default WelcomeMessage;
