/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useEffect, useState } from "react";
import { getGamificationCampaigns, isDevelopmentStore } from "app/api";
import { authenticate } from "app/shopify.server";
import { CustomEmptyState, PageLayout, Typography } from "app/components";
import { GAME_LABELS, STATUS_LABELS, SORT_MAP } from "app/constants";
import { formatDateString } from "app/utils/date";

import {
  PlanType,
  PageSize,
  ToneValue,
  ButtonVariant,
  CampaignSortValue,
  SortType,
  FilterType,
} from "app/constants/enums";

import { capitalize, resolveAll, getToneForLabel } from "app/utils";

import {
  useFetcher,
  useLoaderData,
  ActionFunctionArgs,
  LoaderFunctionArgs,
  useRouteLoaderData,
  HeadersFunction,
  useRouteError,
} from "react-router";

// Types
import { IGamificationCampaign } from "app/definitions/types";
import { IRootData } from "../app";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { BOOK_CALL_URL, SETUP_GUIDE_URL } from "app/constants/onboarding";
import prisma from "app/db.server";
import { getRemainingTrialDays } from "app/utils/trial.server";
import { checkActiveSubscription } from "redis/api/shopify/billing.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, redirect } = await authenticate.admin(request);

  const shopRecord = await prisma.shop.findUnique({
    where: { domain: session.shop },
    select: { trialEndsAt: true },
  });
  const stillInCustomTrial =
    shopRecord?.trialEndsAt != null && shopRecord.trialEndsAt > new Date();
  if (stillInCustomTrial) {
    throw new Response(
      "Billing setup is temporarily unavailable, please try again shortly.",
      { status: 503 },
    );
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
        returnUrl: `https://admin.shopify.com/store/${shop}/apps/${appSlug}/app/gamification-campaigns`,
      });
    }

    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);
    return { campaigns: campaigns.data ?? [], error: null };
  } catch (error) {
    if (error instanceof Response) throw error;
    return {
      campaigns: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

export default function GamificationCampaigns() {
  const fetcher = useFetcher();
  const isLoading = fetcher.state === "submitting";
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  const rootData = useRouteLoaderData("routes/app") as IRootData | undefined;
  const hasUsageSubscription = rootData?.hasUsageSubscription ?? false;

  const loaderData = useLoaderData<{ campaigns: IGamificationCampaign[] }>();
  const campaigns = loaderData?.campaigns ?? [];

  const [filterValue, setFilterValue] = useState<FilterType>(FilterType.All);
  const [sortValue, setSortValue] = useState<CampaignSortValue>(
    CampaignSortValue.Campaign,
  );
  const [sortType, setSortType] = useState<SortType>(SortType.Ascending);

  const SORT_TYPE_MAP: Record<
    CampaignSortValue,
    "date" | "string" | "default"
  > = {
    [CampaignSortValue.StartDate]: "date",
    [CampaignSortValue.EndDate]: "date",
    [CampaignSortValue.Campaign]: "string",
    [CampaignSortValue.Status]: "string",
    [CampaignSortValue.Game]: "string",
  };
  const sortOptions = SORT_MAP[SORT_TYPE_MAP[sortValue] ?? "default"];

  const getSortedCampaigns = () => {
    return (campaigns ?? [])
      .filter((c) => {
        switch (filterValue) {
          case FilterType.Active:
            return c.status === 1;
          case FilterType.Ended:
            return c.status === 4;
          default:
            return true;
        }
      })
      .sort((a, b) => {
        if (!sortValue) return 0;

        const getField = (c: IGamificationCampaign) => {
          switch (sortValue) {
            case CampaignSortValue.Campaign:
              return c.name.toLowerCase();
            case CampaignSortValue.Status:
              return (STATUS_LABELS[c.status] ?? "").toLowerCase();
            case CampaignSortValue.StartDate:
              return new Date(c.start as string).getTime();
            case CampaignSortValue.EndDate:
              return c.end ? new Date(c.end as string).getTime() : 0;
            case CampaignSortValue.Game:
              return (GAME_LABELS[c.gameType] ?? "").toLowerCase();
            default:
              return "";
          }
        };

        const fieldA = getField(a);
        const fieldB = getField(b);

        if (fieldA < fieldB) return sortType === SortType.Ascending ? -1 : 1;
        if (fieldA > fieldB) return sortType === SortType.Ascending ? 1 : -1;
        return 0;
      });
  };

  const filteredCampaigns = getSortedCampaigns();

  const actions = {
    primary: {
      content: "Create New Gamification Campaign",
      accessibilityLabel: "Create New Gamification Campaign",
      href: "/app/create-gamification-campaign",
    },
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

  return (
    <>
      {!hasUsageSubscription ? (
        <AccessRestricted />
      ) : (
        <PageLayout
          title="Post-Purchase Gamification Campaign"
          primaryAction={actions.primary}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              minHeight: "65vh",
            }}
          >
            <s-section padding="none">
              <s-table>
                <s-grid
                  slot="filters"
                  gap="small-200"
                  gridTemplateColumns="1fr auto"
                >
                  {/* Filters */}
                  <div className="flex gap-1">
                    {Object.values(FilterType).map((type) => (
                      <button
                        key={type}
                        className={`filter${filterValue === type ? " active" : ""}`}
                        onClick={() => setFilterValue(type)}
                      >
                        {capitalize(type)}
                      </button>
                    ))}
                  </div>
                  <style>
                    {`
                      .filter {
                        border: none;
                        background: transparent;
                        padding: 6px 13px;
                        border-radius: 0.5rem;
                        margin-right: 1px;
                      }

                      .filter:hover {
                        cursor: pointer;
                        background-color: #f1f1f1;
                      }

                      .filter.active {
                        background: #EBEBEB;
                        font-weight: 600;
                      }
                    `}
                  </style>

                  {/* Sort icon button → tooltip + sort popover */}
                  <s-button
                    icon="sort"
                    variant="secondary"
                    accessibilityLabel="Sort"
                    interestFor="sort-tooltip"
                    commandFor="sort-popover"
                  />
                  <s-tooltip id="sort-tooltip">Sort by</s-tooltip>

                  {/* SORT POPOVER */}
                  <s-popover id="sort-popover">
                    <s-stack gap="none" minInlineSize="150px">
                      <s-box padding="small small none small">
                        <s-choice-list
                          label="Sort by"
                          name="Sort by"
                          onChange={(e) => {
                            setSortValue(
                              e.currentTarget.values[0] as CampaignSortValue,
                            );
                            setSortType(SortType.Ascending);
                          }}
                        >
                          {Object.values(CampaignSortValue).map((option) => (
                            <s-choice
                              key={option}
                              value={option}
                              selected={sortValue === option}
                            >
                              {capitalize(option)}
                            </s-choice>
                          ))}
                        </s-choice-list>
                      </s-box>
                      <s-divider />
                      <s-box padding="small">
                        {sortOptions.map((option) => (
                          <div
                            key={option.value}
                            className={`sort-option flex items-center cursor-pointer my-1 ${
                              sortType === option.value ? "selected" : ""
                            }`}
                            onClick={() => setSortType(option.value)}
                          >
                            <s-icon
                              type={
                                option.value === SortType.Ascending
                                  ? "arrow-up"
                                  : "arrow-down"
                              }
                            />
                            {capitalize(option.label)}
                          </div>
                        ))}
                        <style>
                          {`
                            .sort-option {
                              padding: 5px 10px;
                              gap: 5px;
                              border-radius: 8px;
                              background-color: #fff;
                            }

                            .sort-option:hover {
                              background-color: #f1f1f1;
                            }

                            .sort-option.selected {
                              background-color: #ebebeb;
                              font-weight: 600;
                            }
                          `}
                        </style>
                      </s-box>
                    </s-stack>
                  </s-popover>
                </s-grid>

                {/* Table Headers */}
                <s-table-header-row>
                  <s-table-header listSlot="primary">Campaign</s-table-header>
                  <s-table-header>Status</s-table-header>
                  <s-table-header>Start Date</s-table-header>
                  <s-table-header>End Date</s-table-header>
                  <s-table-header>Game</s-table-header>
                </s-table-header-row>

                {/* Table Body */}
                <s-table-body>
                  {filteredCampaigns.map((campaign) => {
                    const rowDelegateId = `campaign-${campaign.id}-link`;
                    return (
                      <s-table-row
                        key={campaign.id}
                        clickDelegate={rowDelegateId}
                      >
                        <s-table-cell>
                          <s-link
                            id={rowDelegateId}
                            href={`/app/gamification-campaign/${campaign.id}`}
                            tone="neutral"
                          >
                            <s-text>{campaign.name}</s-text>
                          </s-link>
                        </s-table-cell>
                        <s-table-cell>
                          <s-badge
                            color="base"
                            tone={
                              campaign.status === 4
                                ? undefined
                                : ((getToneForLabel(
                                    STATUS_LABELS[campaign.status] as string,
                                  ) as `${ToneValue}`) ?? "info")
                            }
                          >
                            {capitalize(
                              STATUS_LABELS[campaign.status] ?? "Unknown",
                            )}
                          </s-badge>
                        </s-table-cell>
                        <s-table-cell>
                          {formatDateString(campaign.start as string)}
                        </s-table-cell>
                        <s-table-cell>
                          {campaign.end
                            ? formatDateString(campaign.end as string)
                            : "Not set"}
                        </s-table-cell>
                        <s-table-cell>
                          {capitalize(
                            GAME_LABELS[campaign.gameType] ?? "Unknown",
                          )}
                        </s-table-cell>
                      </s-table-row>
                    );
                  })}
                </s-table-body>
              </s-table>
              {filteredCampaigns.length === 0 && (
                <CustomEmptyState
                  keyword="campaigns"
                  message="Try changing the filters, search items or create a new gamification campaign"
                />
              )}
            </s-section>

            <div style={{ marginTop: "auto" }}>
              <div
                style={{
                  textAlign: "center",
                  padding: "24px 16px",
                  maxWidth: "600px",
                  margin: "0 auto",
                }}
              >
                <Typography
                  type="heading"
                  text="Ready to Launch Your Spend & Win Campaign?"
                  size="base"
                />
                <s-box paddingBlockStart="small-200">
                  <s-text>
                    Follow our{" "}
                    <a
                      href={SETUP_GUIDE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#2F6CFF" }}
                    >
                      Quick Start Guide ↗
                    </a>{" "}
                    or book a{" "}
                    <a
                      href={BOOK_CALL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#2F6CFF" }}
                    >
                      Free 20-minute Setup Call ↗
                    </a>{" "}
                    with our team. We will help you get your campaign up and
                    running to increase average order value and drive more
                    revenue.
                  </s-text>
                </s-box>
              </div>
            </div>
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
  const error = useRouteError();
  const [filterValue, setFilterValue] = useState<FilterType>(FilterType.All);
  const [sortValue, setSortValue] = useState<CampaignSortValue>(
    CampaignSortValue.Campaign,
  );
  const [sortType, setSortType] = useState<SortType>(SortType.Ascending);
  const SORT_TYPE_MAP: Record<
    CampaignSortValue,
    "date" | "string" | "default"
  > = {
    [CampaignSortValue.StartDate]: "date",
    [CampaignSortValue.EndDate]: "date",
    [CampaignSortValue.Campaign]: "string",
    [CampaignSortValue.Status]: "string",
    [CampaignSortValue.Game]: "string",
  };
  const sortOptions = SORT_MAP[SORT_TYPE_MAP[sortValue] ?? "default"];
  console.error("GamificationCampaigns route error:", error);

  return (
    <PageLayout title="Post-Purchase Gamification Campaign">
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: "65vh",
        }}
      >
        <s-section padding="none">
          <s-table>
            <s-grid
              slot="filters"
              gap="small-200"
              gridTemplateColumns="1fr auto"
            >
              {/* Filters */}
              <div className="flex gap-1">
                {Object.values(FilterType).map((type) => (
                  <button
                    key={type}
                    className={`filter${filterValue === type ? " active" : ""}`}
                    onClick={() => setFilterValue(type)}
                  >
                    {capitalize(type)}
                  </button>
                ))}
              </div>
              <style>
                {`
                .filter {
                  border: none;
                  background: transparent;
                  padding: 6px 13px;
                  border-radius: 0.5rem;
                  margin-right: 1px;
                }

                .filter:hover {
                  cursor: pointer;
                  background-color: #f1f1f1;
                }

                .filter.active {
                  background: #EBEBEB;
                  font-weight: 600;
                }
              `}
              </style>

              {/* Sort icon button → tooltip + sort popover */}
              <s-button
                icon="sort"
                variant="secondary"
                accessibilityLabel="Sort"
                interestFor="sort-tooltip"
                commandFor="sort-popover"
              />
              <s-tooltip id="sort-tooltip">Sort by</s-tooltip>

              {/* SORT POPOVER */}
              <s-popover id="sort-popover">
                <s-stack gap="none" minInlineSize="150px">
                  <s-box padding="small small none small">
                    <s-choice-list
                      label="Sort by"
                      name="Sort by"
                      onChange={(e) => {
                        setSortValue(
                          e.currentTarget.values[0] as CampaignSortValue,
                        );
                        setSortType(SortType.Ascending);
                      }}
                    >
                      {Object.values(CampaignSortValue).map((option) => (
                        <s-choice
                          key={option}
                          value={option}
                          selected={sortValue === option}
                        >
                          {capitalize(option)}
                        </s-choice>
                      ))}
                    </s-choice-list>
                  </s-box>
                  <s-divider />
                  <s-box padding="small">
                    {sortOptions.map((option) => (
                      <div
                        key={option.value}
                        className={`sort-option flex items-center cursor-pointer my-1 ${
                          sortType === option.value ? "selected" : ""
                        }`}
                        onClick={() => setSortType(option.value)}
                      >
                        <s-icon
                          type={
                            option.value === SortType.Ascending
                              ? "arrow-up"
                              : "arrow-down"
                          }
                        />
                        {capitalize(option.label)}
                      </div>
                    ))}
                    <style>
                      {`
                      .sort-option {
                        padding: 5px 10px;
                        gap: 5px;
                        border-radius: 8px;
                        background-color: #fff;
                      }

                      .sort-option:hover {
                        background-color: #f1f1f1;
                      }

                      .sort-option.selected {
                        background-color: #ebebeb;
                        font-weight: 600;
                      }
                    `}
                    </style>
                  </s-box>
                </s-stack>
              </s-popover>
            </s-grid>

            {/* Table Headers */}
            <s-table-header-row>
              <s-table-header listSlot="primary">Campaign</s-table-header>
              <s-table-header>Status</s-table-header>
              <s-table-header>Start Date</s-table-header>
              <s-table-header>End Date</s-table-header>
              <s-table-header>Game</s-table-header>
            </s-table-header-row>
          </s-table>
          <CustomEmptyState
            keyword="campaigns"
            message="Something went wrong loading this page. Please refresh or try again shortly."
          />
        </s-section>

        <div style={{ marginTop: "auto" }}>
          <div
            style={{
              textAlign: "center",
              padding: "24px 16px",
              maxWidth: "600px",
              margin: "0 auto",
            }}
          >
            <Typography
              type="heading"
              text="Ready to Launch Your Spend & Win Campaign?"
              size="base"
            />
            <s-box paddingBlockStart="small-200">
              <s-text>
                Follow our{" "}
                <a
                  href={SETUP_GUIDE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#2F6CFF" }}
                >
                  Quick Start Guide ↗
                </a>{" "}
                or book a{" "}
                <a
                  href={BOOK_CALL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#2F6CFF" }}
                >
                  Free 20-minute Setup Call ↗
                </a>{" "}
                with our team. We will help you get your campaign up and running
                to increase average order value and drive more revenue.
              </s-text>
            </s-box>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
