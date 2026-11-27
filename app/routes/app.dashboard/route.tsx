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
  isDevelopmentStore,
} from "app/api";
import {
  DateRangePicker,
  ExtensionNotice,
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
  useRouteError,
  useRevalidator,
} from "react-router";
import { BOOK_CALL_URL, SETUP_GUIDE_URL } from "app/constants/onboarding";
import prisma from "app/db.server";
import { getRemainingTrialDays } from "app/utils/trial.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, billing, session } = await authenticate.admin(request);
  const shop = session.shop.replace(".myshopify.com", "");
  const appSlug = process.env.SHOPIFY_ADMIN_APP_SLUG;
  const isTest = await isDevelopmentStore(admin);

  const shopRecord = await prisma.shop.findUnique({
    where: { domain: session.shop },
    select: { trialEndsAt: true },
  });
  const trialDays = getRemainingTrialDays(shopRecord?.trialEndsAt ?? null);

  return await billing.request({
    plan: PlanType.UsagePlan,
    isTest,
    trialDays,
    returnUrl: `https://admin.shopify.com/store/${shop}/apps/${appSlug}/app/dashboard`,
  });
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { admin, billing, session } = await authenticate.admin(request);
    const isTest = await isDevelopmentStore(admin);

    const { hasActivePayment } = await billing.check({
      plans: [PlanType.UsagePlan],
      isTest,
    });

    if (!hasActivePayment) {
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
        returnUrl: `https://admin.shopify.com/store/${shop}/apps/${appSlug}/app/dashboard`,
      });
    }

    const shopSubdomain = session.shop.replace(".myshopify.com", "");
    const themeEditorUrl = `https://admin.shopify.com/store/${shopSubdomain}/themes/current/editor?context=apps`;
    // Opens the theme editor directly on the Cart page, via the
    // previewPath query param — needed because Cart Credit Progress
    // (an app block) must be manually placed there, unlike app embeds
    // which are toggled globally regardless of which page is open.
    const cartThemeEditorUrl = `https://admin.shopify.com/store/${shopSubdomain}/themes/current/editor?previewPath=%2Fcart`;
    const checkoutEditorUrl = `https://admin.shopify.com/store/${shopSubdomain}/settings/checkout/editor`;

    const [shop] = await resolveAll([getShopDetails(admin)]);
    if (shop.error) throw new Error(shop.error);
    const ianaTz = shop.data?.ianaTimezone;

    const currentThemeId = toNumericThemeId(await getCurrentThemeId(admin));
    const themeCompatibility = currentThemeId
      ? await getThemeCompatibility(session.shop, currentThemeId)
      : null;

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop, ianaTz),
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
      themeEditorUrl,
      cartThemeEditorUrl,
      checkoutEditorUrl,
      currentThemeId,
      themeCompatibility,
    };
  } catch (error) {
    console.log({ error });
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
          <ExtensionNotice
            themeEditorUrl={themeEditorUrl}
            cartThemeEditorUrl={cartThemeEditorUrl}
            checkoutEditorUrl={checkoutEditorUrl}
            currentThemeId={currentThemeId}
            themeCompatibility={themeCompatibility}
            hasExistingCampaign={true}
            onCampaignButtonClick={() => navigate("/app/gamification-campaigns")}
          />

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
