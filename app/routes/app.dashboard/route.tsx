import { boundary } from "@shopify/shopify-app-react-router/server";
import { DateRangePicker, PageLayout, WelcomeMessage } from "app/components";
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
} from "react-router";
import { resolveAll } from "app/utils";
import { DateRange } from "app/components/common/DateRangePicker";
import { getDashboardMetrics } from "app/api";
import { IRootData } from "../app";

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
    const authenticated =  await authenticate.admin(request);
    const { admin, session } = authenticated;

    const url = new URL(request.url);
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");

    const compareStart = url.searchParams.get("compareStart");
    const compareEnd = url.searchParams.get("compareEnd");

    if (!startDate || !endDate || !compareStart || !compareEnd) {
      return { metricsDetails: [] };
    }

    const [response] = await resolveAll([
      getDashboardMetrics(admin, session.shop, 
        { startDate: startDate!, endDate: endDate!},
        { startDate: compareStart!, endDate: compareEnd!}
      ),
    ]);
    if (response.error) throw new Error(response.error);
    const {
      averageOrderValue,
      returningCustomerRate,
      additionalRevenue,
      averageCustomerLifetimeValue,
    } = response.data;
    const metricsDetails = [
      {
        title: "Additional Revenue Generated From Gamification Post Purchase.",
        value: `SGD $${additionalRevenue.value}`,
        change: additionalRevenue.difference.percent,
        changePositive: additionalRevenue.difference.change,
      },
      {
        title: "Average Order Value",
        value: `SGD $${averageOrderValue.value}`,
        change: averageOrderValue.difference.percent,
        changePositive: averageOrderValue.difference.change,
      },
      {
        title: "Returning Customer Rate",
        value: `${returningCustomerRate.value}%`,
        change: returningCustomerRate.difference.percent,
        changePositive: returningCustomerRate.difference.change,
      },
      {
        title: "Average Customer Lifetime Value",
        value: `SGD $${averageCustomerLifetimeValue.value}`,
        change: averageCustomerLifetimeValue.difference.percent,
        changePositive: averageCustomerLifetimeValue.difference.change,
      },
    ];
    return { metricsDetails };
  } catch (error) {
    return { error };
  }
};

export default function Dashboard() {
  const navigate = useNavigate();
  const fetcher = useFetcher<{ confirmationUrl?: string }>();
  const { hasUsageSubscription } = useRouteLoaderData(
    "routes/app",
  ) as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

  const { metricsDetails } = useLoaderData<{
    metricsDetails: IMetricDetail[];
  }>();
  const [isNewUser, setIsNewUser] = useState(false);

  const [compareRange, setCompareRange] = useState<DateRange>();
  const [customRange, setCustomRange] = useState<DateRange>();

  const getDefaultCustomRange = (): DateRange => {
    const today = new Date();
    return { since: today, until: today };
  };

  const getDefaultCompareRange = (): DateRange => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - 6);
    return { since: start, until: today };
  };

  useEffect(() => {
    const url = new URL(window.location.href);
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");
    const compareStart = url.searchParams.get("compareStart");
    const compareEnd = url.searchParams.get("compareEnd");

    if (!startDate || !endDate || !compareStart || !compareEnd) {
      const custom = getDefaultCustomRange();
      const compare = getDefaultCompareRange();

      const sinceStr = custom.since.toISOString().split("T")[0];
      const untilStr = custom.until.toISOString().split("T")[0];
      const compareSinceStr = compare.since.toISOString().split("T")[0];
      const compareUntilStr = compare.until.toISOString().split("T")[0];

      navigate(
        `?startDate=${sinceStr}&endDate=${untilStr}&compareStart=${compareSinceStr}&compareEnd=${compareUntilStr}`,
        { replace: true },
      );

      setCustomRange(custom);
      setCompareRange(compare);
    }
  }, []);

  const renderMetrics = () => {
    return (
      <s-grid gridTemplateColumns="repeat(4, 1fr)" gap="base">
        {(metricsDetails as IMetricDetail[]).map((metric, index) => (
          <s-section key={index} heading={metric.title}>
            <s-stack
              direction="inline"
              justifyContent="space-between"
              alignItems="center"
            >
              <s-text>{metric.value}</s-text>
              <s-stack direction="inline">
                <div
                  style={{
                    display: "inline-flex",
                    transform: metric.changePositive
                      ? "rotate(0deg)"
                      : "rotate(90deg)",
                  }}
                >
                  <s-icon
                    type="arrow-up-right"
                    tone={
                      metric.changePositive
                        ? ToneValue.Success
                        : ToneValue.Critical
                    }
                  />
                </div>
                <s-text
                  tone={
                    metric.changePositive
                      ? ToneValue.Success
                      : ToneValue.Critical
                  }
                >
                  {metric.change}%
                </s-text>
              </s-stack>
            </s-stack>
          </s-section>
        ))}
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
              rowGap="small-200"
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

              <text style={{ fontSize: "1rem", fontWeight: 500 }}>
                Access Restricted
              </text>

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
      <WelcomeMessage
        title="Welcome!"
        subtitle="New to Gamification Post Purchase?"
        message="By gamifying post purchase, it encourages customers to spend more on your store to win prizes. This increases revenue, average order value and lifetime customer value."
        btnText="Create New Gamification Campaign"
        onBtnClick={() => navigate("/app/create-gamification-campaign")}
      />
    );
  }

  return (
    <>
      {!hasUsageSubscription ? (
        <AccessRestricted />
      ) : (
        <PageLayout title="Dashboard">
          <DateRangePicker
            compareRange={compareRange}
            setCompareRange={setCompareRange}
            customRange={customRange}
            setCustomRange={setCustomRange}
          />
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
