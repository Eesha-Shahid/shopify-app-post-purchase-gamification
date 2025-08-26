import { useLoaderData, useNavigate } from "@remix-run/react";
import { Page } from "@shopify/polaris";
import { CustomTable } from "app/components";
import { GAME_LABELS, STATUS_LABELS } from "app/constants";
import { IGamificationCampaign } from "app/models";
import {
  capitalize,
  parseDate,
  prepareFailedResponse,
  prepareSuccessResponse,
  ResponsePayload,
} from "app/utils";

export const loader = async () => {
  try {
    const campaigns = {
      data: [
        {
          id: 1,
          name: "Campaign 1",
          status: 1,
          start: "2025-08-21T14:35:00.000Z",
          end: "2025-08-21T14:35:00.000Z",
          gameType: 1,
        },
        {
          id: 2,
          name: "Campaign 2",
          status: 2,
          start: "2025-08-21T14:35:00.000Z",
          end: "2025-08-21T14:35:00.000Z",
          gameType: 2,
        },
        {
          id: 3,
          name: "Campaign 3",
          status: 1,
          start: "2025-08-21T14:35:00.000Z",
          end: "2025-08-21T14:35:00.000Z",
          gameType: 3,
        },
      ] as unknown as IGamificationCampaign,
    };
    return prepareSuccessResponse(
      { campaigns: campaigns.data },
      "Fetched Gamification Data Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Gamification Data");
  }
};

export default function Gamification() {
  const navigate = useNavigate();
  const { data } =
    useLoaderData<ResponsePayload<{ campaigns: IGamificationCampaign[] }>>();
  const { campaigns } = data;

  const actions = {
    primary: {
      content: "Create New Gamification Campaign",
      accessibilityLabel: "Create New Gamification Campaign action label",
      onAction: () => navigate("/app/create-gamification-campaign"),
    },
    cancel: {
      onAction: () => {},
      disabled: false,
      loading: false,
    },
  };

  const renderTable = () => (
    <CustomTable
      includeFilters
      data={campaigns.map((campaign) => ({
        ...campaign,
        status: STATUS_LABELS[campaign.status],
        startDate: parseDate(campaign.start as string),
        endDate: parseDate(campaign.end as string)
      }))}
      resourceName={{
        singular: "campaign",
        plural: "campaigns",
      }}
      columns={[
        { title: "Start Date", key: "startDate" },
        { title: "End Date", key: "endDate" },
        { title: "Game", key: "gameType" },
      ]}
      renderers={{
        gameType: (value: number) => capitalize(GAME_LABELS[value]),
      }}
      primaryRoute={"/app/gamification-campaign/"}
      actions={actions}
    />
  );

  return (
    <Page
      fullWidth
      title="Gamification Post Purchase Campaign"
      primaryAction={actions.primary}
    >
      {renderTable()}
    </Page>
  );
}
