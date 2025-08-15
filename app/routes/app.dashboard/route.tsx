import { useLoaderData } from "@remix-run/react";
import {
  BlockStack,
  Box,
  Button,
  Card,
  Icon,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import { DateRangePicker } from "app/components/DateRangePicker";
import { ArrowDiagonalIcon } from "@shopify/polaris-icons";
import { useState } from "react";

// Dummy Data for Metric Cards
export const loader = async () => {
  return {
    metrics: [
      {
        title: "Additional Revenue Generated From Gamification Post Purchase.",
        value: "SGD $1,708,780",
        change: "",
        changePositive: false,
      },
      {
        title: "Average Order Value",
        value: "SGD $108.28",
        change: "31%",
        changePositive: true,
      },
      {
        title: "Returning Customer Rate",
        value: "45.73%0",
        change: "88%",
        changePositive: true,
      },
      {
        title: "Average Customer Lifetime Value",
        value: "SGD $2078.53",
        change: "31%",
        changePositive: true,
      },
    ],
  };
};

export default function Dashboard() {
  const { metrics } = useLoaderData<typeof loader>();
  const [isNewUser, setIsNewUser] = useState(false);
  return (
    <Page fullWidth>
      {/* IF USER IS NOT NEW */}
      {!isNewUser ? (
        <Layout sectioned>
          {/* HEADER SECTION */}
          <Layout.Section>
            <BlockStack gap="1000">
              <Text variant="headingLg" as="h1">
                Dashboard
              </Text>
              {/* DATE-RANGE PICKER */}
              <DateRangePicker />
            </BlockStack>
          </Layout.Section>

          {/* METRIC CARDS SECTION */}
          <Layout.Section>
            <InlineStack gap="400" align="center">
              {metrics.map((m, i) => (
                <Box key={i} maxWidth="300px">
                  <Card>
                    <BlockStack gap="800" align="space-between">
                      <Text variant="headingLg" as="p" fontWeight="regular">
                        {m.title}
                      </Text>

                      <InlineStack
                        align="space-between"
                        blockAlign="end"
                        gap="100"
                      >
                        <Text variant="headingLg" as="h3">
                          {m.value}
                        </Text>
                        <InlineStack align="center" blockAlign="end">
                          <Icon
                            source={m.changePositive ? ArrowDiagonalIcon : ""}
                            tone="subdued"
                          />
                          <Text
                            variant="bodySm"
                            as="p"
                            fontWeight="semibold"
                            tone="subdued"
                          >
                            {m.change}
                          </Text>
                        </InlineStack>
                      </InlineStack>
                    </BlockStack>
                  </Card>
                </Box>
              ))}
            </InlineStack>
          </Layout.Section>

          {/* WELCOME SECTION */}
          <Layout.Section>
            <Box paddingBlockStart="2000">
              <BlockStack gap="800" inlineAlign="center" align="center">
                <Text variant="headingXl" as="h2" fontWeight="medium">
                  Welcome Back!
                </Text>

                <BlockStack gap="400" inlineAlign="center">
                  <Text variant="bodyLg" as="p">
                    Keep the momentum going.
                  </Text>
                  <Text variant="bodyLg" as="p" alignment="center">
                    Manage your ongoing gamification campaigns and continue
                    turning post-purchase {<br />} moments into engaging
                    experiences, helping you boost repeat orders, increase
                    average {<br />} order value, and grow overall revenue.
                  </Text>
                </BlockStack>

                <Button
                  variant="primary"
                  size="large"
                  onClick={() => {
                    alert("Button Clicked");
                  }}
                >
                  Manage Gamification Campaign
                </Button>
              </BlockStack>
            </Box>
          </Layout.Section>
        </Layout>
      ) : (
        // IF USER IS NEW
        <Layout sectioned>
          <Layout.Section>
            <Box paddingBlockStart="2000">
              <BlockStack gap="800" inlineAlign="center" align="center">
                <Text variant="heading2xl" as="h2" fontWeight="medium">
                  Welcome!
                </Text>

                <BlockStack gap="400" inlineAlign="center">
                  <Text variant="bodyLg" as="p">
                    New to Gamification Post Purchase?
                  </Text>
                  <Text variant="bodyLg" as="p" alignment="center">
                    By gamifying post purchase, it encourages customers to spend
                    more on your store to {<br />} win prizes. This increases
                    revenue, average order value and lifetime customer value.
                  </Text>
                </BlockStack>

                <Button
                  variant="primary"
                  size="large"
                  onClick={() => {
                    alert("Button Clicked");
                  }}
                >
                  Create New Gamification Campaign
                </Button>
              </BlockStack>
            </Box>
          </Layout.Section>
        </Layout>
      )}
    </Page>
  );
}
