import { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { useFetcher, useLoaderData, useNavigate, useRouteLoaderData } from "@remix-run/react";
import { BlockStack, Button, Card, Page, Text } from "@shopify/polaris";
import { getGamificationCampaigns } from "app/api";
import { authenticate } from "app/api/shopify.server";
import { CustomTable } from "app/components";
import { GAME_LABELS, STATUS_LABELS } from "app/constants";
import { PlanType } from "app/constants/enums";
import { IGamificationCampaign } from "app/definitions/types";
import {
  capitalize,
  formatDateString,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  ResponsePayload,
} from "app/utils";
import { IRootData } from "../app/route";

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
        return new Response(JSON.stringify({ confirmationUrl: reauthUrl }), {
          headers: { "Content-Type": "application/json" },
        });
      }
    }
    return null;
  }
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session } = await authenticate.admin(request);
    const [ campaigns ] = await resolveAll([ getGamificationCampaigns(session.shop) ])
    if (campaigns.error) throw new Error(campaigns.error)
    return prepareSuccessResponse(
      { campaigns: campaigns.data },
      "Gamification Data Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Gamification Data");
  }
};

export default function Gamification() {
  const fetcher = useFetcher<typeof action>();
  const { hasUsageSubscription } = useRouteLoaderData("routes/app") as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;
  
  const navigate = useNavigate();
  const { data } =
    useLoaderData<ResponsePayload<{ campaigns: IGamificationCampaign[] }>>();
  const { campaigns } = data;

  const actions = {
    primary: {
      content: "Create New Gamification Campaign",
      accessibilityLabel: "Create New Gamification Campaign action label",
      onAction: () => navigate("/app/create-gamification-campaign"),
    },
    cancel: {
      onAction: () => {},
      disabled: false,
      loading: false,
    },
  };

  const renderTable = () => (
    <CustomTable
      includeFilters
      data={campaigns.map((campaign) => ({
        ...campaign,
        status: STATUS_LABELS[campaign.status],
        startDate: formatDateString(campaign.start as string),
        endDate: campaign.end ? formatDateString(campaign.end as string) : null,
        disabled: campaign.status === 4
      }))}
      resourceName={{
        singular: "campaign",
        plural: "campaigns",
      }}
      columns={[
        { title: "Start Date", key: "startDate" },
        { title: "End Date", key: "endDate" },
        { title: "Game", key: "gameType" },
      ]}
      renderers={{
        endDate: (value: string | null) => value ?? 'Not set',
        gameType: (value: number) => capitalize(GAME_LABELS[value]),
      }}
      primaryRoute={"/app/gamification-campaign"}
      actions={actions}
    />
  );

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
    <Page
      fullWidth
      title="Gamification Post Purchase Campaign"
      {...(hasUsageSubscription && { primaryAction: actions.primary })}
    >
      {hasUsageSubscription ? renderTable() : <AccessRestricted />}
    </Page>
  );
}
