import { useEffect, useState } from "react";
import { ButtonVariant, PageSize, PlanType } from "app/constants/enums";
import { authenticate } from "app/shopify.server";
import { resolveAll } from "app/utils";

import {
  getGamificationCampaigns,
  getOrdersAndPrizesByCampaignID,
  isDevelopmentStore,
} from "app/api";

import {
  PageLayout,
  Typography,
  CampaignSelector,
  IndexTablePrizes,
  EmptyIndexTablePrizes,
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
  HeadersFunction,
  useRouteError,
} from "react-router";

// Types
import { IRootData } from "../app";
import {
  IOrder,
  IOrderAndPrize,
  IGamificationCampaign,
} from "app/definitions/types";
import { boundary } from "@shopify/shopify-app-react-router/server";
import prisma from "app/db.server";
import { getRemainingTrialDays } from "app/utils/trial.server";
import { checkActiveSubscription } from "redis/api/shopify/billing.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { redirect, session } = await authenticate.admin(request);
  const shopRecord = await prisma.shop.findUnique({
    where: { domain: session.shop },
    select: { trialEndsAt: true },
  });
  const stillInCustomTrial = shopRecord?.trialEndsAt != null && shopRecord.trialEndsAt > new Date();
  if (stillInCustomTrial) {
    throw new Response("Billing setup is temporarily unavailable, please try again shortly.", { status: 503 });
  }

  const storeHandle = session.shop.replace(".myshopify.com", "");
  return redirect(
    `https://admin.shopify.com/store/${storeHandle}/charges/${process.env.SHOPIFY_ADMIN_APP_SLUG}/pricing_plans`,
    { target: "_top" },
  );
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { admin, billing, session } = await authenticate.admin(request);
    const shop = session.shop;
    const isTest = await isDevelopmentStore(admin);
    const hasActiveSubscription = await checkActiveSubscription(session.shop);

    if (!hasActiveSubscription) {
      const appSlug = process.env.SHOPIFY_ADMIN_APP_SLUG;
      const shop = session.shop.replace(".myshopify.com", "");

      const shopRecord = await prisma.shop.findUnique({
        where: { domain: session.shop },
        select: { trialEndsAt: true },
      });
      const trialDays = getRemainingTrialDays(shopRecord?.trialEndsAt ?? null);

      return await billing.request({
        plan: PlanType.UsagePlan,
        isTest,
        trialDays,
        returnUrl: `https://admin.shopify.com/store/${shop}/apps/${appSlug}/app/orders`,
      });
    }

    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId");

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop, true),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);

    let orders: (IOrderAndPrize &
      Pick<IOrder, "orderNumber" | "gameToken" | "hmac" | "gameLink">)[] = [];

    const campaignsData = campaigns.data ?? [];

    if (campaignsData.length === 0) {
      return { campaigns: [], orders: [] };
    }

    const targetCampaignId =
      campaignId ||
      campaignsData
        .find((c: IGamificationCampaign) => c.status === 1)
        ?.id.toString() ||
      campaignsData[0]?.id;

    if (targetCampaignId) {
      const [ordersResult] = await resolveAll([
        getOrdersAndPrizesByCampaignID(admin, shop, Number(targetCampaignId)),
      ]);
      if (ordersResult.error) throw new Error(ordersResult.error);
      orders = ordersResult.data;
    }

    return {
      campaigns: campaignsData,
      orders: orders ?? [],
    };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { campaigns: [], orders: [], error };
  }
};

export default function OrdersAndPrizesWon() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const [searchParams] = useSearchParams();
  const fetcher = useFetcher();
  const isLoading = fetcher.state === "submitting";
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  const isDataLoading =
    navigation.state === "loading" &&
    navigation.location?.pathname === location.pathname &&
    isClient;

  const actionData = useActionData<{
    error?: string;
    success: boolean;
    message: string;
  }>();

  const rootData = useRouteLoaderData("routes/app") as IRootData | undefined;
  const hasUsageSubscription = rootData?.hasUsageSubscription ?? false;

  const loaderData = useLoaderData<{
    campaigns: IGamificationCampaign[];
    orders: IOrderAndPrize[];
    error?: unknown;
  }>();
  const { campaigns = [], orders = [], error } = loaderData ?? {};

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
    if (actionData?.error && typeof shopify !== "undefined") {
      shopify.toast.show(actionData.error, {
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
                {!isClient ? (
                  <s-button variant={ButtonVariant.Primary} disabled>
                    Loading…
                  </s-button>
                ) : (
                  <fetcher.Form method="post">
                    <s-button
                      variant={ButtonVariant.Primary}
                      type="submit"
                      disabled={isLoading}
                    >
                      {isLoading
                        ? "Redirecting to billing..."
                        : "Purchase a subscription"}
                    </s-button>
                  </fetcher.Form>
                )}
              </s-stack>
            </s-stack>
          </s-box>
        </s-section>
      </s-page>
    );
  };

  if (error) {
    return (
      <PageLayout title="Order & Prizes Won">
        <s-section padding="base">
          <s-text>
            Something went wrong loading your data. Please refresh the page or
            try again later.
          </s-text>
        </s-section>
      </PageLayout>
    );
  }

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
                Pick<IOrder, "orderNumber" | "gameLink" | "customerID">)[]
            }
          />
        </PageLayout>
      )}
    </>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};

export function ErrorBoundary() {
  const error = useRouteError();
  console.error("OrdersAndPrizesWon route error:", error);
  return (
    <PageLayout title="Order & Prizes Won">
      <s-section padding="none">
        <EmptyIndexTablePrizes/>
      </s-section>
    </PageLayout>
  );
}