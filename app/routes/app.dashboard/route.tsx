import { useEffect, useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { DateRange } from "app/components/common/DateRangePicker";
import { IRootData } from "../app";
import { authenticate } from "app/shopify.server";
import { METRIC_CONFIG } from "app/constants";
import { resolveAll } from "app/utils";
import { getShopLocalDateTimeStrings } from "app/utils/date";
import {
  getDashboardMetrics,
  getGamificationCampaigns,
  getMainThemeId,
  getSettingsData,
  getShopDetails,
  getThemeAppEmbedStatuses,
} from "app/api";
import {
  DateRangePicker,
  PageLayout,
  Typography,
  WelcomeMessage,
} from "app/components";
import {
  ButtonVariant,
  PageSize,
  PlanType,
  ToneValue,
} from "app/constants/enums";
import {
  LoaderFunctionArgs,
  HeadersFunction,
  useFetcher,
  useLoaderData,
  ActionFunctionArgs,
  useNavigate,
  useRouteLoaderData,
  useNavigation,
  useLocation,
} from "react-router";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);
  const shop = session.shop.replace(".myshopify.com", "");

  try {
    await billing.request({
      plan: PlanType.UsagePlan,
      isTest: true,
      returnUrl: `https://admin.shopify.com/store/${shop}/apps/post-purchase-gamification/app/dashboard`,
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
    const authenticated = await authenticate.admin(request);
    const { admin, session } = authenticated;

    const shopSubdomain = session.shop.replace(".myshopify.com", "");
    const themeEditorUrl = `https://admin.shopify.com/store/${shopSubdomain}/themes/current/editor`;

    const themeId = await getMainThemeId(admin);

    let anyMissingOrDisabled = true;
    let gameBarEnabled = false;
    let iconWidgetEnabled = false;
    if (themeId) {
      const settingsData = await getSettingsData(admin, themeId);
      const status = getThemeAppEmbedStatuses(settingsData);
      anyMissingOrDisabled = status.anyMissingOrDisabled;
      gameBarEnabled = status.gameBarEnabled;
      iconWidgetEnabled = status.iconWidgetEnabled;
    }

    const [shop] = await resolveAll([getShopDetails(admin)]);
    if (shop.error) throw new Error(shop.error);

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop, shop.data.ianaTimezone),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);
    else if (campaigns.data.length === 0) {
      return {
        metrics: null,
        isNewUser: true,
        themeAppEmbeds: {
          anyMissingOrDisabled,
          gameBarEnabled,
          iconWidgetEnabled,
        },
        themeEditorUrl,
      };
    }

    const url = new URL(request.url);
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");

    if (!startDate || !endDate) {
      return {
        metrics: null,
        success: false,
        themeAppEmbeds: {
          anyMissingOrDisabled,
          gameBarEnabled,
          iconWidgetEnabled,
        },
        themeEditorUrl,
      };
    }

    const [response] = await resolveAll([
      getDashboardMetrics(admin, session.shop, {
        startDate,
        endDate,
      }),
    ]);
    if (response.error) throw new Error(response.error);

    const {
      averageOrderValue,
      totalGamePlays,
      additionalRevenue,
      averageCustomerLifetimeValue,
    } = response.data;

    return {
      metrics: {
        additionalRevenue,
        averageOrderValue,
        totalGamePlays,
        averageCustomerLifetimeValue,
      },
      isNewUser: false,
      themeAppEmbeds: {
        anyMissingOrDisabled,
        gameBarEnabled,
        iconWidgetEnabled,
      },
      themeEditorUrl,
    };
  } catch (error) {
    return { error, success: false };
  }
};

export default function Dashboard() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const location = useLocation();
  const fetcher = useFetcher<{ confirmationUrl?: string }>();
  const { hasUsageSubscription, ianaTimezone } = useRouteLoaderData(
    "routes/app",
  ) as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

  const { metrics, isNewUser, themeAppEmbeds, themeEditorUrl } = useLoaderData<{
    metrics: Record<string, any> | null;
    isNewUser: boolean;
    themeAppEmbeds: {
      anyMissingOrDisabled: boolean;
      gameBarEnabled: boolean;
      iconWidgetEnabled: boolean;
    };
    themeEditorUrl: string;
  }>();

  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());
  const [activeDateRange, setActiveDateRange] = useState<DateRange>({
    since: now.dateStr,
    until: now.dateStr,
  });

  const isMetricsLoading =
    navigation.state === "loading" &&
    navigation.location?.pathname === location.pathname;

  const handleDateRangeChange = (
    valueOrUpdater: DateRange | ((prev: DateRange) => DateRange),
  ) => {
    setActiveDateRange((prev) =>
      typeof valueOrUpdater === "function"
        ? (valueOrUpdater as (prev: DateRange) => DateRange)(prev)
        : valueOrUpdater,
    );
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const currentStart = params.get("startDate");
    const currentEnd = params.get("endDate");

    // Only navigate if params are missing or differ from active range
    if (
      currentStart !== activeDateRange.since ||
      currentEnd !== activeDateRange.until
    ) {
      navigate(
        `?startDate=${activeDateRange.since}&endDate=${activeDateRange.until}`,
        { replace: true },
      );
    }
  }, [activeDateRange, navigate, location.search]);

  useEffect(() => {
    const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());
    setActiveDateRange({
      since: now.dateStr,
      until: now.dateStr,
    });
  }, [location.pathname]);

  const ThemeEmbedNotice = () => {
    if (!themeAppEmbeds?.anyMissingOrDisabled) return null;

    return (
      <s-section padding="base">
        <s-banner tone="info" heading="Finish theme setup">
          <s-paragraph tone="neutral" color="subdued">
            Your theme app embeds are not fully enabled. To start showing the
            Game Bar and Icon Widget on your storefront, enable both blocks in
            the theme editor.
          </s-paragraph>

          <s-unordered-list>
            {!themeAppEmbeds.gameBarEnabled && (
              <s-list-item>
                Enable the <s-text type="strong">Game Bar</s-text> app embed.
              </s-list-item>
            )}
            {!themeAppEmbeds.iconWidgetEnabled && (
              <s-list-item>
                Enable the <s-text type="strong">Icon Widget</s-text> app embed.
              </s-list-item>
            )}
          </s-unordered-list>

          <s-stack direction="inline" gap="base" alignItems="center">
            <s-button
              variant={ButtonVariant.Primary}
              onClick={() => window.open(themeEditorUrl, "_blank")}
            >
              Open in theme editor
            </s-button>
            <s-text tone="neutral" color="subdued">
              This message will disappear once both embeds are enabled.
            </s-text>
          </s-stack>
        </s-banner>
      </s-section>
    );
  };

  const renderMetrics = () => {
    return (
      // <div key={metric.key} className="metric-card">
      <s-grid gridTemplateColumns="repeat(4, 1fr)" gap="base">
        {METRIC_CONFIG.map((metric) => {
          const data = metrics?.[metric.key];

          return (
            <s-section key={metric.key} heading={metric.title}>
              <s-stack
                direction="inline"
                justifyContent="space-between"
                alignItems="center"
              >
                <s-text
                  tone={!data ? ToneValue.Caution : "neutral"}
                  color={isMetricsLoading ? "subdued" : "base"}
                >
                  {isMetricsLoading
                    ? "Loading..."
                    : data === null
                      ? "Undefined"
                      : metric.format(data)}
                </s-text>
              </s-stack>
            </s-section>
          );
        })}
      </s-grid>
      // </div>
    );
  };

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

  if (isNewUser) {
    return (
      <>
        {!hasUsageSubscription ? (
          <AccessRestricted />
        ) : (
          <s-box paddingBlock="large" paddingInline="large">
            {/* Show theme embed disclaimer for new users too */}
            <ThemeEmbedNotice />

            <WelcomeMessage
              title="Welcome!"
              subtitle="New to Gamification Post Purchase?"
              message="By gamifying post purchase, it encourages customers to spend more on your store to win prizes. This increases revenue, average order value and lifetime customer value."
              btnText="Create New Gamification Campaign"
              onBtnClick={() => navigate("/app/create-gamification-campaign")}
            />
          </s-box>
        )}
      </>
    );
  }

  return (
    <>
      {!hasUsageSubscription ? (
        <AccessRestricted />
      ) : (
        <PageLayout title="Dashboard">
          <ThemeEmbedNotice />

          <s-stack direction="inline" gap="small" alignItems="center">
            <DateRangePicker
              since={activeDateRange.since}
              until={activeDateRange.until}
              onChange={handleDateRangeChange}
            />
          </s-stack>

          {renderMetrics()}

          <WelcomeMessage
            title="Welcome Back!"
            subtitle="Keep the momentum going."
            message="Manage your ongoing gamification campaigns and continue turning post-purchase moments into engaging experiences, helping you boost repeat orders, increase average order value, and grow overall revenue."
            btnText="Manage Gamification Campaign"
            onBtnClick={() => navigate("/app/gamification-campaigns")}
          />
        </PageLayout>
      )}
    </>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
