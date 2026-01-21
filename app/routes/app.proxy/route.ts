import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";

// Types
import type { LoaderFunction, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../../shopify.server";
import {
  getActiveGamificationCampaign,
  getCustomerGameData,
  getGamificationCampaignById,
  getWidgetSettings,
} from "app/api";
import { BlockHandle } from "app/constants/enums";

export const loader: LoaderFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  const { session, storefront } = await authenticate.public.appProxy(request);

  if (!session || !storefront) {
    return prepareFailedResponse("You are not authorized", null, 401);
  }

  const url = new URL(request.url);
  const blockID = url.searchParams.get("block");

  if (!blockID) {
    return prepareFailedResponse("Missing Block Type", null, 400);
  }

  const match = Object.values(BlockHandle).find((handle) =>
    blockID.includes(handle),
  );

  try {
    switch (match) {
      case BlockHandle.GameBar:
        const customerID = url.searchParams.get("id");
        if (!customerID) {
          return prepareSuccessResponse(null, "Customer not logged in!");
        }

        const [response] = await resolveAll([
          getCustomerGameData(Number(customerID)),
        ]);
        if (response.error) throw new Error(response.error);

        return prepareSuccessResponse(
          response.data,
          "Customer Game Data Fetched Successfully",
        );

      case BlockHandle.IconWidget:
        const [activeCampaign, widgetResponse] = await resolveAll([
          getActiveGamificationCampaign(session.shop),
          getWidgetSettings(session.shop),
        ]);

        if (activeCampaign.error) throw new Error(activeCampaign.error);
        if (widgetResponse.error) throw new Error(widgetResponse.error);

        if (activeCampaign.data) {
          const [campaign] = await resolveAll([
            getGamificationCampaignById(activeCampaign.data.id, session.shop),
          ]);
          if (campaign.error) throw new Error(campaign.error);
          return prepareSuccessResponse(
            {
              gameDetails: {
                creditPerAmount: campaign.data.creditPerAmount,
                prizes: campaign.data.prizes,
              },
              settings: {
                ...widgetResponse.data,
                iconDisplay: widgetResponse.data.iconDisplay === "enabled",
              },
            },
            "Icon Widget Data Fetched Successfully.",
          );
        }
        return prepareSuccessResponse(null, "No Active Campaign Currently");
      default:
        return prepareFailedResponse("Unknown Block Type", null, 400);
    }
  } catch (error) {
    return prepareFailedResponse(
      error,
      `Failed To Fetch ${match === BlockHandle.GameBar ? "Customer Game" : "Icon Widget"} Data`,
    );
  }
};
