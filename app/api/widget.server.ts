import { HttpError } from "app/utils/error";
import db from "app/db.server";
import { WidgetSettings } from "@prisma/client";
import { defaultSettings } from "app/routes/app.settings/route";
import { getGamificationCampaigns } from "./gamification-campaign.server";
import { IGamificationCampaign } from "app/definitions/types";

import {
  prepareSuccessResponse,
  prepareFailedResponse,
  resolveAll,
} from "app/utils";

const getWidgetSettings = async (shop: string) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const data = await db.widgetSettings.findFirst({
      where: { shop },
    });

    const [campaigns] = await resolveAll([getGamificationCampaigns(shop)]);
    if (campaigns.error) throw new Error(campaigns.error);

    // Determine widgetType
    const activeCampaign = campaigns.data.find(
      (c: IGamificationCampaign) => c.status === 1
    );

    const scheduledCampaign = campaigns.data.find(
      (c: IGamificationCampaign) => c.status === 3
    );

    const widgetType =
      activeCampaign?.gameType ??
      scheduledCampaign?.gameType ??
      1;

    console.log({ widgetType })

    const widgetSettings = data
      ? { ...data, widgetType }
      : { ...defaultSettings, widgetType };

    return prepareSuccessResponse(
      widgetSettings,
      "General Settings Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch General Settings");
  }
};

const createWidgetSettings = async (settings: Omit<WidgetSettings, "id">) => {
  try {
    if (!settings.shop) throw new HttpError("Unauthorized Access", 401);
    const newSettings = await db.widgetSettings.create({ data: settings });
    return prepareSuccessResponse(
      newSettings,
      "Widget Settings Created Successfully",
      201,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create Widget Settings");
  }
};

const updateWidgetSettings = async (
  shop: string,
  settings: Omit<WidgetSettings, "id" | "shop">,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const widgetResponse = await db.widgetSettings.findFirst({
      where: { shop },
    });

    let updatedSettings;
    if (widgetResponse) {
      updatedSettings = await db.widgetSettings.update({
        where: { id: widgetResponse.id, shop: shop },
        data: settings,
      });
    } else {
      const [createResponse] = await resolveAll([
        createWidgetSettings({
          ...settings,
          shop: shop,
        }),
      ]);
      if (createResponse.error) throw new Error(createResponse.error);
      updatedSettings = createResponse.data;
    }
    return prepareSuccessResponse(
      updatedSettings.data,
      "Widget Settings Updated Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Update Widget Settings");
  }
};

export { getWidgetSettings, createWidgetSettings, updateWidgetSettings };
