import { useState } from "react";
import {
  ActionFunctionArgs,
  LoaderFunctionArgs,
  useFetcher,
  useLoaderData,
  useNavigate,
  useRouteLoaderData,
} from "react-router";
import { getGamificationCampaigns } from "app/api";
import { authenticate } from "app/shopify.server";
import { CustomEmptyState, PageLayout, Typography } from "app/components";
import { GAME_LABELS, STATUS_LABELS } from "app/constants";
import {
  ButtonVariant,
  PageSize,
  PlanType,
  ToneValue,
} from "app/constants/enums";
import { IGamificationCampaign } from "app/definitions/types";
import {
  capitalize,
  formatDateString,
  getToneForLabel,
  resolveAll,
} from "app/utils";
import { IRootData } from "../app";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);
  const shop = session.shop.replace(".myshopify.com", "");

  try {
    await billing.request({
      plan: PlanType.UsagePlan,
      isTest: true,
      returnUrl: `https://admin.shopify.com/store/${shop}/apps/post-purchase-gamification/app/gamification-campaigns`,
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
    const { session } = await authenticate.admin(request);
    const [campaigns] = await resolveAll([
      getGamificationCampaigns(session.shop),
    ]);
    if (campaigns.error) throw new Error(campaigns.error);
    return { campaigns: campaigns.data };
  } catch (error) {
    return { error };
  }
};

export default function GamificationCampaigns() {
  const fetcher = useFetcher<{ confirmationUrl?: string }>();
  const { hasUsageSubscription } = useRouteLoaderData(
    "routes/app",
  ) as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

  const [searchQuery, setSearchQuery] = useState("");

  const navigate = useNavigate();
  const { campaigns } = useLoaderData<{ campaigns: IGamificationCampaign[] }>();

  const [filterValue, setFilterValue] = useState<"all" | "active" | "disabled">(
    "all",
  );
  const [sortValue, setSortValue] = useState<string | null>(null);
  const [sortType, setSortType] = useState<string | null>(null);

  // FILTERING
  const filteredCampaigns = [...campaigns]
    .filter((c) => {
      if (filterValue === "all") return true;
      if (filterValue === "active") return c.status === 1;
      if (filterValue === "disabled") return c.status === 4;
      return true;
    })
    .filter((c) => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      if (!sortValue || !sortType) return 0;

      let fieldA: string | number = "";
      let fieldB: string | number = "";

      switch (sortValue) {
        case "campaign":
          fieldA = a.name.toLowerCase();
          fieldB = b.name.toLowerCase();
          break;
        case "status":
          fieldA = (STATUS_LABELS[a.status] ?? "").toLowerCase();
          fieldB = (STATUS_LABELS[b.status] ?? "").toLowerCase();
          break;
        case "start date":
          fieldA = new Date(a.start as string).getTime();
          fieldB = new Date(b.start as string).getTime();
          break;
        case "end date":
          fieldA = a.end ? new Date(a.end as string).getTime() : 0;
          fieldB = b.end ? new Date(b.end as string).getTime() : 0;
          break;
        case "game":
          fieldA = (GAME_LABELS[a.gameType] ?? "").toLowerCase();
          fieldB = (GAME_LABELS[b.gameType] ?? "").toLowerCase();
          break;
      }

      if (fieldA < fieldB) return sortType === "asc" ? -1 : 1;
      if (fieldA > fieldB) return sortType === "asc" ? 1 : -1;
      return 0;
    });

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
          title="Gamification Post Purchase Campaign"
          primaryAction={actions.primary}
        >
          <s-section padding="none">
            <s-table>
              <s-grid
                slot="filters"
                gap="small-200"
                gridTemplateColumns="1fr auto"
              >
                {/* Filters */}
                <s-stack gap="small" direction="inline">
                  <button
                    className={`filter ${filterValue === "all" ? "active" : ""}`}
                    onClick={() => setFilterValue("all")}
                  >
                    All
                  </button>
                  <button
                    className={`filter ${filterValue === "active" ? "active" : ""}`}
                    onClick={() => setFilterValue("active")}
                  >
                    Active
                  </button>
                  <button
                    className={`filter ${filterValue === "disabled" ? "active" : ""}`}
                    onClick={() => setFilterValue("disabled")}
                  >
                    Disabled
                  </button>
                </s-stack>
                <style>
                  {`
                    .filter {
                      border: none;
                      background: transparent;
                      padding: 8px 15px;
                      border-radius: 0.5rem;
                    }

                    .filter:hover {
                      cursor: pointer;
                      background: #EBEBEB;
                    }

                    .filter.active {
                      background: #EBEBEB;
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

                {/* SORT POPOVER */}
                <s-popover id="sort-popover">
                  <s-stack gap="none" minInlineSize="150px">
                    <s-box padding="small">
                      <s-choice-list
                        label="Sort by"
                        name="Sort by"
                        onChange={(e) =>
                          setSortValue(e.currentTarget.values[0])
                        }
                      >
                        {[
                          "campaign",
                          "status",
                          "start date",
                          "end date",
                          "game",
                        ].map((option) => (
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
                      <s-choice-list
                        label="Order by"
                        name="Order by"
                        onChange={(e) => setSortType(e.currentTarget.values[0])}
                      >
                        {["asc", "desc"].map((option) => (
                          <s-choice
                            key={option}
                            value={option}
                            selected={sortType === option}
                          >
                            {capitalize(option)}
                          </s-choice>
                        ))}
                      </s-choice-list>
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
                          {capitalize(STATUS_LABELS[campaign.status])}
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
                        {capitalize(GAME_LABELS[campaign.gameType])}
                      </s-table-cell>
                    </s-table-row>
                  );
                })}
              </s-table-body>
            </s-table>
            {campaigns.length === 0 && (
              <CustomEmptyState
                keyword="campaigns"
                message="Try changing the filters, search items or create a new gamification campaign"
              />
            )}
          </s-section>
        </PageLayout>
      )}
    </>
  );
}
