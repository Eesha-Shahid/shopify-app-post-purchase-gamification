import { Button, Layout, Page, Text } from "@shopify/polaris";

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
      </Layout>
    </Page>
  );
}
