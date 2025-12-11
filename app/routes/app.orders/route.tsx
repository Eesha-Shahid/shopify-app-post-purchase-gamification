import { useState } from "react";
import { useLoaderData, useNavigate } from "@remix-run/react";
import { LoaderFunctionArgs } from "@remix-run/node";
import { authenticate } from "app/api/shopify.server";
import { Box, Card, EmptyState, InlineStack, Layout, Page, Text } from "@shopify/polaris";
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

  return (
    <Page fullWidth>
      <Layout sectioned>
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
    </Page>
  );
}
