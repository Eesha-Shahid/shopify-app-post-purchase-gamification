import type { ActionFunctionArgs } from "@remix-run/node";
import {
  Form,
  redirect,
  useFetcher,
  useRouteLoaderData,
} from "@remix-run/react";
import { BlockStack, Button, Card, Page, Text, Spinner } from "@shopify/polaris";
import { authenticate } from "app/api/shopify.server";
import type { IRootData } from "../app/route";
import { PlanType } from "app/constants/enums";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);
  const shop = session.shop.replace(".myshopify.com", "");

  try {
    await billing.request({
      plan: PlanType.UsagePlan,
      isTest: true,
      returnUrl: `https://admin.shopify.com/store/${shop}/apps/post-purchase-gamification/app/`,
    });

    return null;
  } catch (error) {
    if (error instanceof Response) {
      const reauthUrl = error.headers.get(
        "x-shopify-api-request-failure-reauthorize-url",
      );
      if (reauthUrl) {
        console.log({ reauthUrl })
        return new Response(JSON.stringify({ confirmationUrl: reauthUrl }), {
          headers: { "Content-Type": "application/json" },
        });
      }
    }
    return null;
  }
};

export default function Index() {
  const fetcher = useFetcher<typeof action>();
  const { hasUsageSubscription } = useRouteLoaderData("routes/app") as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

  const AccessRestricted = () => {
    return (
      <Card padding="800">
        <BlockStack gap="400" align="center">
          <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
            <img
              src="https://img.icons8.com/?size=100&id=119512&format=png&color=000000"
              alt="Access denied icon"
              style={{ width: "120px", height: "120px" }}
            />
          </div>
          <Text variant="headingLg" as="h1" alignment="center">
            Access Restricted
          </Text>
          <BlockStack gap="200" align="center">
            <Text as="p" alignment="center">
              This page is inaccessible because your account does not have an active subscription.
            </Text>
            <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
              {!confirmationUrl ? (
                <fetcher.Form method="post">
                  <Button
                    variant="primary"
                    submit
                    loading={isLoading}
                    disabled={isLoading}
                  >
                    Purchase a subscription
                  </Button>
                </fetcher.Form>
              ) : (
                <Button
                  variant="primary"
                  url={confirmationUrl}
                  external
                >
                  Go to Shopify to confirm payment
                </Button>
              )}
            </div>
          </BlockStack>
        </BlockStack>
      </Card>
    );
  };

  return (
    <Page fullWidth title="Shopify Post Purchase Gamification">
      {hasUsageSubscription ? null : <AccessRestricted />}
    </Page>
  );
}
