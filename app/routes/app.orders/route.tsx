import { Box, InlineStack, Layout, Page, Text } from "@shopify/polaris";
import IndexTablePrizes from "app/components/orders_and_prizes/IndexTablePrizes";
import SelectDropDown from "app/components/SelectDropDown";

export default function OrdersAndPrizesWon() {
  return (
    <Page fullWidth>
      <Layout sectioned>
        {/* HEADER SECTION */}
        <Layout.Section>
          <Text variant="headingLg" as="h1">
            Orders & Prizes Won
          </Text>
        </Layout.Section>

        {/* DROPDOWN BUTTON */}
        <Box paddingInlineEnd="800">
          <InlineStack align="end">
            <SelectDropDown />
          </InlineStack>
        </Box>

        {/* INDEX TABLE HERE */}
        <Layout.Section>
          <Box>
            <IndexTablePrizes />
          </Box>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
