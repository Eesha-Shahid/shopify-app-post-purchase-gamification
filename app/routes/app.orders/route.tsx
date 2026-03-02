import { useState } from "react";
import {
  ActionFunctionArgs,
  LoaderFunctionArgs,
  useFetcher,
  useLoaderData,
  useNavigate,
  useRouteLoaderData,
  useSearchParams,
} from "react-router";
import { authenticate } from "app/shopify.server";
import { CustomSelect, IndexTablePrizes, PageLayout, Typography } from "app/components";
import { resolveAll } from "app/utils";
import {
  IGamificationCampaign,
  IOrder,
  IOrderAndPrize,
} from "app/definitions/types";
import {
  getGamificationCampaigns,
  getOrdersAndPrizesByCampaignID,
} from "app/api";
import { ButtonVariant, PageSize, PlanType } from "app/constants/enums";
import { IRootData } from "../app";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);
  const shop = session.shop.replace(".myshopify.com", "");

  try {
    await billing.request({
      plan: PlanType.UsagePlan,
      isTest: true,
      returnUrl: `https://admin.shopify.com/store/${shop}/apps/post-purchase-gamification/app/orders`,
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
    const { admin, session } = await authenticate.admin(request);
    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId");

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop, true),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);

    let orders: any = { data: [] };

    if (campaigns.data && campaigns.data.length == 0) {
      return {
        campaigns: [],
        orders: [],
      };
    }

    const targetCampaignId = campaignId || campaigns.data[0]?.id;

    if (targetCampaignId) {
      const [ordersResult] = await resolveAll([
        getOrdersAndPrizesByCampaignID(
          admin,
          session.shop,
          Number(targetCampaignId),
        ),
      ]);
      if (ordersResult.error) throw new Error(ordersResult.error);
      const baseUrl = process.env.VITE_APP_URL;
      orders = {
        data: ordersResult.data.map((order: any) => ({
          ...order,
          gameLink: order.gameToken && order.hmac
            ? `${baseUrl}/?token=${order.gameToken}&hmac=${order.hmac}`
            : null,
        })),
      };
    }

    return {
      campaigns: campaigns.data,
      orders: orders.data ?? [],
    };
  } catch (error) {
    return { error };
  }
};

export default function OrdersAndPrizesWon() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fetcher = useFetcher<{ confirmationUrl?: string }>();
  
  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;
  
  const { hasUsageSubscription } = useRouteLoaderData(
    "routes/app",
  ) as IRootData;
  const { campaigns, orders } = useLoaderData<{
    campaigns: IGamificationCampaign[];
    orders: IOrderAndPrize[];
  }>();

  const selectedCampaign =
    searchParams.get("campaignId") ||
    (campaigns.length > 0 ? campaigns[0].id.toString() : null);

  const handleChange = (value: string) => {
    navigate(`?campaignId=${value}`);
  };

  const AccessRestricted = () => {
    return (
      <s-page inlineSize={PageSize.Large}>
        <s-section padding="base">
          <s-box paddingBlock='large-200'>
            <s-stack
              direction="block"
              alignItems="center"
              alignContent='center'
              justifyContent="center"
              gap="small"
              blockSize="100%"
            >
              <s-box maxInlineSize="200px" maxBlockSize="200px" overflow="hidden">
                <s-image
                  alt="Access denied icon"
                  src="https://cdn-icons-png.flaticon.com/512/10309/10309213.png"
                  aspectRatio="16/9"
                  objectFit="contain"
                  inlineSize="fill"
                ></s-image>
              </s-box>

              <Typography type="heading" text='Access Restricted' size='base' />

              <s-stack direction="block" alignItems="center" rowGap="small">
                <s-text>
                  This page is inaccessible because your account does not have an
                  active subscription.
                </s-text>

                <s-stack direction="block" alignItems="center">
                  {!confirmationUrl ? (
                    <fetcher.Form method="post">
                      <s-button
                        variant={ButtonVariant.Primary}
                        type="submit"
                        loading={isLoading}
                        disabled={isLoading}
                      >
                        Purchase a subscription
                      </s-button>
                    </fetcher.Form>
                  ) : (
                    <s-button
                      variant={ButtonVariant.Primary}
                      onClick={() => window.open(confirmationUrl, "_blank")}
                    >
                      Go to Shopify to confirm payment
                    </s-button>
                  )}
                </s-stack>
              </s-stack>
            </s-stack>
          </s-box>
        </s-section>
      </s-page>
    );
  };

  return (
    <>
      {!hasUsageSubscription ? (
        <AccessRestricted />
      ) : (
        <PageLayout
          title="Order & Prizes Won"
          actionsRender={
            <s-stack inlineSize="250px">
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
            </s-stack>
          }
        >
          <IndexTablePrizes
            orders={
              orders as unknown as (IOrderAndPrize &
                Pick<
                  IOrder,
                  "orderNumber" | "gameToken" | "hmac" | "gameLink"
                >)[]
            }
          />
        </PageLayout>
      )}
    </>
  );
}
