import { useFetcher, useLoaderData, useNavigate, useRouteLoaderData } from "@remix-run/react";
import {
  BlockStack,
  Box,
  Button,
  Card,
  Icon,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import { CustomSelect, DateRangePicker } from "app/components";
import { ArrowDiagonalIcon, CalendarIcon } from "@shopify/polaris-icons";
import { useEffect, useState } from "react";
import { WelcomeMessage } from "app/components";
import { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { getDashboardMetrics } from "app/api";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  type ResponsePayload,
} from "app/utils";
import { authenticate } from "app/api/shopify.server";
import { DateRange } from "app/components/common/DateRangePicker";
import { DATE_RANGES } from "app/constants";
import { HttpError } from "app/utils/error";
import { PlanType } from "app/constants/enums";
import { IRootData } from "../app/route";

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
    const authenticated =  await authenticate.admin(request);
    const { admin, session } = authenticated;

    const url = new URL(request.url);
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");

    const compareStart = url.searchParams.get("compareStart");
    const compareEnd = url.searchParams.get("compareEnd");

    if (!startDate || !endDate || !compareStart || !compareEnd) {
      throw new HttpError("Missing Parameters", 400)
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
    return prepareSuccessResponse(
      metricsDetails,
      "Fetched Dashboard Metrics Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed To Fetch Dashboard Metrics");
  }
};

export default function Dashboard() {
  const fetcher = useFetcher<typeof action>();
  const { hasUsageSubscription } = useRouteLoaderData("routes/app") as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;
  
  const { data } = useLoaderData<ResponsePayload<IMetricDetail[]>>();
  const [isNewUser, setIsNewUser] = useState(false);
  const [comparison, setComparison] = useState<string>('week');
  const [activeDateRange, setActiveDateRange] = useState<DateRange>(DATE_RANGES[0]);
  const navigate = useNavigate();

  const handleDateRangeChange = (
    valueOrUpdater: DateRange | ((prev: DateRange) => DateRange)
  ) => {
    setActiveDateRange(prev =>
      typeof valueOrUpdater === "function"
        ? (valueOrUpdater as (prev: DateRange) => DateRange)(prev)
        : valueOrUpdater
    );
  };

  useEffect(() => {
    if (activeDateRange && comparison) {
      const sinceDate = new Date(activeDateRange.period.since);
      const untilDate = new Date(activeDateRange.period.until);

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

      navigate(
        `?startDate=${sinceDate.toISOString().split("T")[0]}&endDate=${
          untilDate.toISOString().split("T")[0]
        }&compareStart=${compareSince.toISOString().split("T")[0]}&compareEnd=${
          compareUntil.toISOString().split("T")[0]
        }`,
        { replace: true },
      );
    }
  }, [activeDateRange, comparison, navigate]);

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
        : <>
          {/* IF USER IS NOT NEW */}
          {!isNewUser ? (
            <Layout sectioned>
              {/* HEADER SECTION */}
              <Layout.Section>
                <BlockStack gap="1000">
                  <Text variant="headingLg" as="h1">
                    Dashboard
                  </Text>
                  <InlineStack gap={'200'}>
                    {/* DATE-RANGE PICKER */}
                    <DateRangePicker 
                      activeDateRange={activeDateRange} 
                      setActiveDateRange={handleDateRangeChange}
                    />
                    <CustomSelect
                      label={
                        <InlineStack gap="100" align="center">
                          <Icon source={CalendarIcon} tone='primary'/>
                          <span>Compare to: </span>
                        </InlineStack>
                      }
                      labelInline
                      options={[
                        { label: 'Previous Week', value: 'week' },
                        { label: 'Previous Month', value: 'month' },
                        { label: 'Previous Year', value: 'year' },
                      ]}
                      currentValue={comparison}
                      onChange={setComparison}
                    />
                  </InlineStack>
                </BlockStack>
              </Layout.Section>

              {/* METRIC CARDS SECTION */}
              <Layout.Section>
                <InlineStack gap="400" align="center">
                  {data &&
                    (data as IMetricDetail[]).map((m, i) => (
                      <Box key={i} maxWidth="300px">
                        <Card padding="500">
                          <BlockStack gap="800" align="space-between">
                            <Text variant="headingLg" as="p" fontWeight="regular">
                              {m.title}
                            </Text>

                            <InlineStack
                              align="space-between"
                              blockAlign="end"
                              gap="100"
                            >
                              <Text variant="headingLg" as="h3">
                                {m.value}
                              </Text>
                              <InlineStack align="center" blockAlign="end">
                                <div
                                  style={{
                                    display: "inline-flex",
                                    transform: m.changePositive ? "rotate(0deg)" : "rotate(90deg)"
                                  }}
                                >
                                  <Icon
                                    source={ArrowDiagonalIcon}
                                    tone={m.changePositive ? "success" : "critical"}
                                  />
                                </div>
                                <Text
                                  variant="bodySm"
                                  as="p"
                                  fontWeight="semibold"
                                  tone={m.changePositive ? "success" : "critical"}
                                >
                                  {m.change}%
                                </Text>
                              </InlineStack>
                            </InlineStack>
                          </BlockStack>
                        </Card>
                      </Box>
                    ))}
                </InlineStack>
              </Layout.Section>

              {/* WELCOME SECTION */}
              <WelcomeMessage
                title="Welcome Back!"
                subtitle="Keep the momentum going."
                message={
                  <>
                    Manage your ongoing gamification campaigns and continue turning
                    post-purchase <br /> moments into engaging experiences, helping
                    you boost repeat orders, increase average <br /> order value,
                    and grow overall revenue.
                  </>
                }
                btnText="Manage Gamification Campaign"
                onBtnClick={() => navigate('/app/gamification-campaigns')}
              />
            </Layout>
          ) : (
            // IF USER IS NEW
            <Layout sectioned>
              <WelcomeMessage
                title="Welcome!"
                subtitle="New to Gamification Post Purchase?"
                message={
                  <>
                    By gamifying post purchase, it encourages customers to spend
                    more on your store to <br /> win prizes. This increases revenue,
                    average order value and lifetime customer value.
                  </>
                }
                btnText="Create New Gamification Campaign"
                onBtnClick={() => {
                  alert("Button Clicked");
                }}
              />
            </Layout>
          )}
        </>
      }
    </Page>
  );
}
