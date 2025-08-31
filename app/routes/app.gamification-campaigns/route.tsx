import { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, useNavigate } from "@remix-run/react";
import { Page } from "@shopify/polaris";
import { getGamificationCampaigns } from "app/api";
import { authenticate } from "app/api/shopify.server";
import { CustomTable } from "app/components";
import { GAME_LABELS, STATUS_LABELS } from "app/constants";
import { IGamificationCampaign } from "app/definitions/types";
import {
  capitalize,
  formatDateString,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  ResponsePayload,
} from "app/utils";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session } = await authenticate.admin(request);
    const [ campaigns ] = await resolveAll([ getGamificationCampaigns(session.shop) ])
    if (campaigns.error) throw new Error(campaigns.error)
    return prepareSuccessResponse(
      { campaigns: campaigns.data },
      "Gamification Data Fetched Successfully",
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
        startDate: formatDateString(campaign.start as string),
        endDate: campaign.end ? formatDateString(campaign.end as string) : null,
        disabled: campaign.status === 4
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
        endDate: (value: string | null) => value ?? 'Not set',
        gameType: (value: number) => capitalize(GAME_LABELS[value]),
      }}
      primaryRoute={"/app/gamification-campaign"}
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
