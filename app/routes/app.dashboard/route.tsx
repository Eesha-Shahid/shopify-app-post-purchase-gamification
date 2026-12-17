import { useEffect, useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { DateRange } from "app/components/common/DateRangePicker";
import { IRootData } from "../app";
import { authenticate } from "app/shopify.server";
import { METRIC_CONFIG } from "app/constants";
import { resolveAll, toNumericThemeId } from "app/utils";
import { getMonthStart, getShopLocalDateTimeStrings } from "app/utils/date";
import {
  getCurrentThemeId,
  getDashboardMetrics,
  getGamificationCampaigns,
  getShopDetails,
  getThemeCompatibility,
} from "app/api";
import {
  DateRangePicker,
  ExtensionNotice,
  PageLayout,
  StoreConversion,
  Typography,
  WelcomeMessage,
} from "app/components";
import {
  getStoreConversion,
  type StoreConversion as StoreConversionData,
} from "app/api/conversion.server";
import {
  ButtonVariant,
  PageSize,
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
  useRouteError,
  useRevalidator,
  isRouteErrorResponse,
} from "react-router";
import { BOOK_CALL_URL, SETUP_GUIDE_URL } from "app/constants/onboarding";
import { redirectToPricingPlans } from "app/utils/billing.server";
import { checkActiveSubscription } from "redis/api/shopify/billing.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { redirect, session } = await authenticate.admin(request);
  return redirectToPricingPlans(session.shop, redirect);
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { admin, redirect, session } = await authenticate.admin(request);
    const hasActiveSubscription = await checkActiveSubscription(session.shop, session.accessToken!);

    if (!hasActiveSubscription) {
      return redirectToPricingPlans(session.shop, redirect);
    }

    const shopSubdomain = session.shop.replace(".myshopify.com", "");
    const themeEditorUrl = `https://admin.shopify.com/store/${shopSubdomain}/themes/current/editor?context=apps`;
    // Opens the theme editor directly on the Cart page, via the
    // previewPath query param — needed because Cart Credit Progress
    // (an app block) must be manually placed there, unlike app embeds
    // which are toggled globally regardless of which page is open.
    const cartThemeEditorUrl = `https://admin.shopify.com/store/${shopSubdomain}/themes/current/editor?previewPath=%2Fcart`;
    const checkoutEditorUrl = `https://admin.shopify.com/store/${shopSubdomain}/settings/checkout/editor?page=thank-you&context=apps`;

    const [shop] = await resolveAll([getShopDetails(admin)]);
    if (shop.error) throw new Error(shop.error);

    const currentThemeId = toNumericThemeId(await getCurrentThemeId(admin));
    const themeCompatibility = currentThemeId
      ? await getThemeCompatibility(session.shop, currentThemeId)
      : null;

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);

    const campaignsData = campaigns.data ?? [];
    if (campaignsData.length === 0) {
      return {
        metrics: null,
        isNewUser: true,
        themeEditorUrl,
        cartThemeEditorUrl,
        checkoutEditorUrl,
        currentThemeId,
        themeCompatibility,
      };
    }

    const url = new URL(request.url);
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");

    if (!startDate || !endDate) {
      return {
        metrics: null,
        success: false,
        themeEditorUrl,
        cartThemeEditorUrl,
        checkoutEditorUrl,
        currentThemeId,
        themeCompatibility,
      };
    }

    const [[response], conversion] = await Promise.all([
      resolveAll([
        getDashboardMetrics(admin, session.shop, {
          startDate,
          endDate,
        }),
      ]),
      // Off until Shopify approves the app for this data. The rest of the
      // dashboard still loads if the report fails.
      process.env.STORE_CONVERSION_ENABLED === "true"
        ? getStoreConversion(admin, {
            since: startDate,
            until: endDate,
            granularity: "day",
            timezone: shop.data.ianaTimezone,
          }).catch((error) => {
            console.log({ storeConversionError: error });
            return null;
          })
        : undefined,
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
      conversion,
      isNewUser: false,
      themeEditorUrl,
      cartThemeEditorUrl,
      checkoutEditorUrl,
      currentThemeId,
      themeCompatibility,
    };
  } catch (error) {
    console.log({ dashboardError: error });
    if (error instanceof Response) throw error;
    return {
      metrics: null,
      isNewUser: false,
      themeEditorUrl: "",
      cartThemeEditorUrl: "",
      checkoutEditorUrl: "",
      currentThemeId: "",
      themeCompatibility: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

export default function Dashboard() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const location = useLocation();
  const fetcher = useFetcher();
  const isLoading = fetcher.state === "submitting";
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  const rootData = useRouteLoaderData("routes/app") as IRootData | undefined;
  const hasUsageSubscription = rootData?.hasUsageSubscription ?? false;
  const ianaTimezone = rootData?.ianaTimezone ?? "UTC";

  const loaderData = useLoaderData<{
    metrics: Record<string, any> | null;
    conversion?: StoreConversionData | null;
    isNewUser: boolean;
    themeEditorUrl: string;
    cartThemeEditorUrl: string;
    checkoutEditorUrl: string;
    currentThemeId: string | null;
    themeCompatibility: {
      status: string;
      themeId: string | null;
      themeName: string | null;
    } | null;
  }>();
  const {
    metrics = null,
    conversion,
    isNewUser = false,
    themeEditorUrl = "",
    cartThemeEditorUrl = "",
    checkoutEditorUrl = "",
    currentThemeId = null,
    themeCompatibility = null,
  } = loaderData ?? {};

  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());
  const [activeDateRange, setActiveDateRange] = useState<DateRange>({
    since: getMonthStart(now.dateStr),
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
      since: getMonthStart(now.dateStr),
      until: now.dateStr,
    });
  }, [location.pathname]);

  const renderMetrics = () => {
    return (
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
                    : data === null || data === undefined
                      ? "Undefined"
                      : metric.format(data)}
                </s-text>
              </s-stack>
            </s-section>
          );
        })}
      </s-grid>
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

  if (isNewUser) {
    return (
      <>
        {!hasUsageSubscription ? (
          <AccessRestricted />
        ) : (
          <s-box paddingBlock="large" paddingInline="large">
            <ExtensionNotice
              themeEditorUrl={themeEditorUrl}
              cartThemeEditorUrl={cartThemeEditorUrl}
              checkoutEditorUrl={checkoutEditorUrl}
              currentThemeId={currentThemeId}
              themeCompatibility={themeCompatibility}
              hasExistingCampaign={false}
              onCampaignButtonClick={() =>
                navigate("/app/create-gamification-campaign")
              }
            />

            <div className="my-4">
              <s-section heading="Need Help Getting Started?">
                <s-stack direction="block" gap="small">
                  <s-text>
                    <s-text type="strong">Quick Start Guide:</s-text> Learn how to
                    set up and launch your first Spend &amp; Win campaign.{" "}
                    <a
                      href={SETUP_GUIDE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#2F6CFF" }}
                    >
                      View Setup Guide ↗
                    </a>
                  </s-text>
                  <s-text>
                    <s-text type="strong">Free Setup Assistance:</s-text> Want our
                    team to help you set up your Spend &amp; Win campaign to
                    increase average order value and revenue?{" "}
                    <a
                      href={BOOK_CALL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#2F6CFF" }}
                    >
                      Book a Free Setup Call ↗
                    </a>
                  </s-text>
                </s-stack>
              </s-section>
            </div>

            <div className="mt-8">
              <WelcomeMessage
                title="Welcome!"
                subtitle="New to Gamification Post Purchase?"
                message="By gamifying post purchase, it encourages customers to spend more on your store to win prizes. This increases revenue, average order value and lifetime customer value."
                btnText="Create New Gamification Campaign"
                onBtnClick={() => navigate("/app/create-gamification-campaign")}
              />
            </div>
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
          <ExtensionNotice
            themeEditorUrl={themeEditorUrl}
            cartThemeEditorUrl={cartThemeEditorUrl}
            checkoutEditorUrl={checkoutEditorUrl}
            currentThemeId={currentThemeId}
            themeCompatibility={themeCompatibility}
            hasExistingCampaign={true}
            onCampaignButtonClick={() => navigate("/app/gamification-campaigns")}
          />

          <div className="my-2">
            <s-section heading="Need Help Getting Started?">
              <s-stack direction="block" gap="small">
                <s-text>
                  <s-text type="strong">Quick Start Guide:</s-text> Learn how to
                  set up and launch your first Spend &amp; Win campaign.{" "}
                  <a
                    href={SETUP_GUIDE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#2F6CFF" }}
                  >
                    View Setup Guides ↗
                  </a>
                </s-text>
                <s-text>
                  <s-text type="strong">Free Setup Assistance:</s-text> Want our
                  team to help you set up your Spend &amp; Win campaign to
                  increase average order value and revenue?{" "}
                  <a
                    href={BOOK_CALL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#2F6CFF" }}
                  >
                    Book a Free Setup Call ↗
                  </a>
                </s-text>
              </s-stack>
            </s-section>
          </div>

          <s-stack direction="inline" gap="small" alignItems="center">
            <DateRangePicker
              since={activeDateRange.since}
              until={activeDateRange.until}
              onChange={handleDateRangeChange}
            />
          </s-stack>

          {renderMetrics()}

          {conversion !== undefined && (
            <StoreConversion
              conversion={conversion}
              isLoading={isMetricsLoading}
            />
          )}

          <div className="mt-8">
            <WelcomeMessage
              title="Welcome Back!"
              subtitle="Keep the momentum going."
              message="Manage your ongoing gamification campaigns and continue turning post-purchase moments into engaging experiences, helping you boost repeat orders, increase average order value, and grow overall revenue."
              btnText="Manage Gamification Campaign"
              onBtnClick={() => navigate("/app/gamification-campaigns")}
            />
          </div>
        </PageLayout>
      )}
    </>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};

export function ErrorBoundary() {
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const error = useRouteError();
  const location = useLocation();
  
  const rootData = useRouteLoaderData("routes/app") as IRootData | undefined;
  const ianaTimezone = rootData?.ianaTimezone ?? "UTC";
  
  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());
  const [activeDateRange, setActiveDateRange] = useState<DateRange>({
    since: getMonthStart(now.dateStr),
    until: now.dateStr,
  });

  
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
  
  // This route defines its own boundary, so it intercepts
  // the bounce before it ever reaches the parent's fix. Must be checked
  // here before any hooks below, so the script actually executes
  // instead of getting swallowed as plain error text.
  if (isRouteErrorResponse(error) && error.status === 200) {
    return boundary.error(error);
  }

  console.error("Dashboard route error:", error);

  return (
    <PageLayout title="Dashboard">
      <s-section heading="Overview">
        <s-banner tone="critical" heading="Something went wrong">
          <s-stack direction="inline" gap="small" alignItems="center">
            <s-text>
              We couldn&apos;t load your dashboard data. Please refresh the page
              or try again shortly.
            </s-text>
            <s-button
              variant={ButtonVariant.Secondary}
              onClick={() => revalidator.revalidate()}
              disabled={revalidator.state === "loading"}
            >
              {revalidator.state === "loading" ? "Retrying..." : "Retry"}
            </s-button>
          </s-stack>
        </s-banner>
      </s-section>

      <s-stack direction="inline" gap="small" alignItems="center">
        <DateRangePicker
          since={activeDateRange.since}
          until={activeDateRange.until}
          onChange={handleDateRangeChange}
        />
      </s-stack>

      <s-grid gridTemplateColumns="repeat(4, 1fr)" gap="base">
        {METRIC_CONFIG.map((metric) => (
          <s-section key={metric.key} heading={metric.title}>
            <s-stack
              direction="inline"
              justifyContent="space-between"
              alignItems="center"
            >
              <s-text color="subdued">—</s-text>
            </s-stack>
          </s-section>
        ))}
      </s-grid>
      <WelcomeMessage
        title="Welcome Back!"
        subtitle="Keep the momentum going."
        message="Manage your ongoing gamification campaigns and continue turning post-purchase moments into engaging experiences, helping you boost repeat orders, increase average order value, and grow overall revenue."
        btnText="Manage Gamification Campaign"
        onBtnClick={() => navigate("/app/gamification-campaigns")}
      />
    </PageLayout>
  );
}
