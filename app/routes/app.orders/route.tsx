import { useState } from "react";
import { useFetcher, useLoaderData, useNavigate, useRouteLoaderData } from "@remix-run/react";
import { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { authenticate } from "app/api/shopify.server";
import { BlockStack, Box, Button, Card, Card, EmptyState, InlineStack, Layout, Page, Text } from "@shopify/polaris";
import { IndexTablePrizes, CustomSelect } from "app/components";
import {
  prepareSuccessResponse,
  prepareFailedResponse,
  ResponsePayload,
  resolveAll,
} from "app/utils";
import {
  IGamificationCampaign,
  IOrder,
  IOrderAndPrize,
} from "app/definitions/types";
import {
  getGamificationCampaigns,
  getOrdersAndPrizesByCampaignID,
} from "app/api";
import { IRootData } from "../app/route";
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
    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId");

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);

    let orders: any = { data: [] };

    if (campaigns.data && campaigns.data.length == 0) {
      return prepareSuccessResponse({campaigns: [], orders: [],},
        "No Campaigns Found"
      )
    }

    const targetCampaignId = campaignId || campaigns.data[0]?.id;

    if (targetCampaignId) {
      const [ordersResult] = await resolveAll([
        getOrdersAndPrizesByCampaignID(
          request,
          session.shop,
          Number(targetCampaignId),
        ),
      ]);
      if (ordersResult.error) throw new Error(ordersResult.error);
      orders = ordersResult;
    }

    return prepareSuccessResponse(
      { campaigns: campaigns.data, orders: orders.data ?? [] },
      "Orders and Prizes Data Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Orders and Prizes Data",
    );
  }
};

export default function OrdersAndPrizesWon() {
  const fetcher = useFetcher<typeof action>();
  const { hasUsageSubscription } = useRouteLoaderData("routes/app") as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

  const { data } = useLoaderData<
    ResponsePayload<{
      campaigns: IGamificationCampaign[];
      orders: IOrderAndPrize[];
    }>
  >();
  const { orders, campaigns } = data;

  const navigate = useNavigate();
  const [selectedCampaign, setSelectedCampaign] = useState<string | null>(
    campaigns.length > 0 ? campaigns[0].id.toString() : null,
  );

  const handleChange = (value: string) => {
    setSelectedCampaign(value);
    navigate(`?campaignId=${value}`);
  };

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
    <Page fullWidth>
      {!hasUsageSubscription 
        ? <AccessRestricted /> 
        : <Layout sectioned>
            <Layout.Section>
              <Text variant="headingLg" as="h1">
                Orders & Prizes Won
              </Text>
            </Layout.Section>

            <Box paddingInlineEnd="800">
              <InlineStack align="end">
                <CustomSelect
                  options={
                    campaigns
                      ? campaigns.map((campaign) => ({
                          value: campaign.id.toString(),
                          label: campaign.name,
                        }))
                      : []
                  }
                  currentValue={selectedCampaign as string}
                  onChange={handleChange}
                />
              </InlineStack>
            </Box>

            <Layout.Section>
              <Box>
                <IndexTablePrizes
                  orders={
                    orders as (IOrderAndPrize &
                      Pick<IOrder, "customerName" | "orderNumber" | "gameToken" | "hmac">)[]
                  }
                />
              </Box>
            </Layout.Section>
          </Layout>
      }
    </Page>
  );
}
