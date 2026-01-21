import { boundary } from "@shopify/shopify-app-react-router/server";
import {
  CustomSelect,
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
import { authenticate } from "app/shopify.server";
import { useEffect, useState } from "react";
import {
  LoaderFunctionArgs,
  HeadersFunction,
  ActionFunctionArgs,
  useFetcher,
  useNavigate,
  useLoaderData,
  useRouteLoaderData,
  useNavigation,
} from "react-router";
import { getShopLocalDateTimeStrings, resolveAll } from "app/utils";
import { DateRange } from "app/components/common/DateRangePicker";
import { getDashboardMetrics, getGamificationCampaigns } from "app/api";
import { IRootData } from "../app";
import { METRIC_CONFIG } from "app/constants";

interface IMetricDetail {
  title: string;
  value: string;
  change: number | null;
  changePositive: boolean;
}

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

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);
    else if (campaigns.data.length === 0) {
      return { metrics: [], isNewUser: true };
    }

    const url = new URL(request.url);
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");

    const compareStart = url.searchParams.get("compareStart");
    const compareEnd = url.searchParams.get("compareEnd");

    if (!startDate || !endDate || !compareStart || !compareEnd) {
      return { metrics: null, success: false };
    }

    const [response] = await resolveAll([
      getDashboardMetrics(
        admin,
        session.shop,
        { startDate: startDate!, endDate: endDate! },
        { startDate: compareStart!, endDate: compareEnd! },
      ),
    ]);
    if (response.error) throw new Error(response.error);

    const {
      averageOrderValue,
      returningCustomerRate,
      additionalRevenue,
      averageCustomerLifetimeValue,
    } = response.data;

    return {
      metrics: {
        additionalRevenue,
        averageOrderValue,
        returningCustomerRate,
        averageCustomerLifetimeValue,
      },
      isNewUser: false,
    };
  } catch (error) {
    return { error, success: false };
  }
};

export default function Dashboard() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const fetcher = useFetcher<{ confirmationUrl?: string }>();
  const { hasUsageSubscription, ianaTimezone } = useRouteLoaderData(
    "routes/app",
  ) as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

  const { metrics, isNewUser } = useLoaderData<{
    metrics: Record<string, any>;
    isNewUser: boolean;
  }>();

  const [comparison, setComparison] = useState<string>("week");
  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());
  const [activeDateRange, setActiveDateRange] = useState<DateRange>({
    since: now.dateStr,
    until: now.dateStr,
  });

  const isMetricsLoading =
    navigation.state !== "idle" &&
    navigation.location?.pathname === "/app/dashboard";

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
    const sinceDate = new Date(activeDateRange.since);
    const untilDate = new Date(activeDateRange.until);

    let compareSince = new Date(sinceDate);
    let compareUntil = new Date(untilDate);

    if (comparison === "week") {
      compareSince.setDate(sinceDate.getDate() - 7);
      compareUntil.setDate(untilDate.getDate() - 1);
    } else if (comparison === "month") {
      compareSince.setMonth(sinceDate.getMonth() - 1);
      compareUntil.setDate(untilDate.getDate() - 1);
    } else if (comparison === "year") {
      compareSince.setFullYear(sinceDate.getFullYear() - 1);
      compareUntil.setDate(untilDate.getDate() - 1);
    }

    const nextParams = {
      startDate: activeDateRange.since,
      endDate: activeDateRange.until,
      compareStart: compareSince.toISOString().split("T")[0],
      compareEnd: compareUntil.toISOString().split("T")[0],
    };

    navigate(
      `?startDate=${nextParams.startDate}&endDate=${nextParams.endDate}` +
        `&compareStart=${nextParams.compareStart}&compareEnd=${nextParams.compareEnd}`,
      { replace: true },
    );
  }, [activeDateRange, comparison, navigate]);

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
                  tone={!data ? ToneValue.Caution : "auto"}
                  color={isMetricsLoading ? "subdued" : "base"}
                >
                  {isMetricsLoading
                    ? "Loading..."
                    : !data
                      ? "Undefined"
                      : metric.format(data.value)}
                </s-text>

                {isMetricsLoading || !data ? (
                  <s-spinner />
                ) : (
                  <s-stack direction="inline">
                    <div
                      style={{
                        display: "inline-flex",
                        transform: data.difference.change
                          ? "rotate(0deg)"
                          : "rotate(90deg)",
                      }}
                    >
                      <s-icon
                        type="arrow-up-right"
                        tone={
                          data.difference.change
                            ? ToneValue.Success
                            : ToneValue.Critical
                        }
                      />
                    </div>
                    <s-text
                      tone={
                        data.difference.change
                          ? ToneValue.Success
                          : ToneValue.Critical
                      }
                    >
                      {data.difference.percent}%
                    </s-text>
                  </s-stack>
                )}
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
                      href={confirmationUrl}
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
      <s-box paddingBlock="large" paddingInline='large'>
        <WelcomeMessage
          title="Welcome!"
          subtitle="New to Gamification Post Purchase?"
          message="By gamifying post purchase, it encourages customers to spend more on your store to win prizes. This increases revenue, average order value and lifetime customer value."
          btnText="Create New Gamification Campaign"
          onBtnClick={() => navigate("/app/create-gamification-campaign")}
        />
      </s-box>
    );
  }

  return (
    <>
      {!hasUsageSubscription ? (
        <AccessRestricted />
      ) : (
        <PageLayout title="Dashboard">
          <s-stack direction="inline" gap="small" alignItems="center">
            <DateRangePicker
              since={activeDateRange.since}
              until={activeDateRange.until}
              onChange={handleDateRangeChange}
            />
            <CustomSelect
              width="250px"
              icon="calendar-compare"
              options={[
                { label: "Previous Week", value: "week" },
                { label: "Previous Month", value: "month" },
                { label: "Previous Year", value: "year" },
              ]}
              currentValue={comparison}
              onChange={setComparison}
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
