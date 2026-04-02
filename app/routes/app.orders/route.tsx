import { useEffect } from "react";
import { ButtonVariant, PageSize, PlanType } from "app/constants/enums";
import { authenticate } from "app/shopify.server";
import { resolveAll } from "app/utils";

import {
  getGamificationCampaigns,
  getOrdersAndPrizesByCampaignID,
} from "app/api";

import {
  PageLayout,
  Typography,
  CampaignSelector,
  IndexTablePrizes,
} from "app/components";

import {
  useFetcher,
  useNavigate,
  useLoaderData,
  useSearchParams,
  useRouteLoaderData,
  ActionFunctionArgs,
  LoaderFunctionArgs,
  useActionData,
  useNavigation,
} from "react-router";

// Types
import { IRootData } from "../app";
import {
  IOrder,
  IOrderAndPrize,
  IGamificationCampaign,
} from "app/definitions/types";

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
    const shop = session.shop;
    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId");

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop, true),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);

    let orders: (IOrderAndPrize &
      Pick<IOrder, "orderNumber" | "gameToken" | "hmac" | "gameLink">)[] = [];

    if (campaigns.data && campaigns.data.length == 0) {
      return {
        campaigns: [],
        orders: [],
      };
    }

    const targetCampaignId =
      campaignId ||
      campaigns.data
        .find((c: IGamificationCampaign) => c.status === 1)
        ?.id.toString() ||
      campaigns.data[0]?.id;

    if (targetCampaignId) {
      const [ordersResult] = await resolveAll([
        getOrdersAndPrizesByCampaignID(admin, shop, Number(targetCampaignId)),
      ]);
      if (ordersResult.error) throw new Error(ordersResult.error);
      orders = ordersResult.data;
    }

    return {
      campaigns: campaigns.data,
      orders: orders ?? [],
    };
  } catch (error) {
    return { campaigns: [], orders: [], error };
  }
};

export default function OrdersAndPrizesWon() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const [searchParams] = useSearchParams();
  const fetcher = useFetcher<{ confirmationUrl?: string }>();

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

  const isDataLoading =
    navigation.state === "loading" &&
    navigation.location?.pathname === location.pathname;

  const actionData = useActionData<{
    error?: string;
    success: boolean;
    message: string;
  }>();

  const { hasUsageSubscription } = useRouteLoaderData(
    "routes/app",
  ) as IRootData;
  const { campaigns, orders } = useLoaderData<{
    campaigns: IGamificationCampaign[];
    orders: IOrderAndPrize[];
  }>();

  const selectedCampaign =
    searchParams.get("campaignId") ||
    (campaigns &&
      campaigns.length > 0 &&
      campaigns.find((c) => c.status === 1)?.id.toString()) ||
    (campaigns && campaigns.length > 0 ? campaigns[0].id.toString() : null);

  const handleChange = (value: string) => {
    navigate(`?campaignId=${value}`);
  };

  useEffect(() => {
    if (actionData?.error) {
      shopify.toast.show(actionData?.error, {
        duration: 5000,
        isError: true,
      });
    }
  }, [actionData]);

  const AccessRestricted = () => {
    return (
      <s-page inlineSize={PageSize.Large}>
        <s-section padding="base">
          <s-box paddingBlock="large-200">
            <s-stack
              direction="block"
              alignItems="center"
              alignContent="center"
              justifyContent="center"
              gap="small"
              blockSize="100%"
            >
              <s-box
                maxInlineSize="200px"
                maxBlockSize="200px"
                overflow="hidden"
              >
                <s-image
                  alt="Access denied icon"
                  src="https://cdn-icons-png.flaticon.com/512/10309/10309213.png"
                  aspectRatio="16/9"
                  objectFit="contain"
                  inlineSize="fill"
                ></s-image>
              </s-box>

              <Typography type="heading" text="Access Restricted" size="base" />

              <s-stack direction="block" alignItems="center" rowGap="small">
                <s-text>
                  This page is inaccessible because your account does not have
                  an active subscription.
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
              <CampaignSelector
                options={
                  campaigns
                    ? campaigns.map((campaign) => ({
                        value: campaign.id.toString(),
                        label: campaign.name,
                        status: campaign.deletedAt ? 5 : campaign.status,
                      }))
                    : []
                }
                selected={selectedCampaign as string}
                onChange={handleChange}
              />
            </s-stack>
          }
        >
        <IndexTablePrizes
            isLoading={isDataLoading}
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
