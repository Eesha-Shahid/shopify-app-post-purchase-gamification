import { BlockStack, Divider, Text } from "@shopify/polaris";

const GamePreview = () => {
  return (
    <BlockStack align="center" gap="400">
      <Text as="h1" variant="headingMd" fontWeight="regular">
        Preview
      </Text>
      <Divider />
    </BlockStack>
  )
}

export default GamePreview;