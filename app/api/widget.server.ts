import {
  prepareSuccessResponse,
  prepareFailedResponse,
  resolveAll,
} from "app/utils";
import { HttpError } from "app/utils/error";
import db from "app/db.server";
import { WidgetSettings } from "@prisma/client";
import { defaultSettings } from "app/routes/app.settings/route";

const getWidgetSettings = async (shop: string) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const data = await db.widgetSettings.findFirst({
      where: { shop },
    });

    // ✅ Fallback to default settings if nothing found
    const widgetSettings = data ?? defaultSettings;

    return prepareSuccessResponse(
      widgetSettings,
      "General Settings Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetch General Settings",
    );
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
  settings: Omit<WidgetSettings, 'id' | 'shop'>,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    const [widgetResponse] = await resolveAll([getWidgetSettings(shop)]);
    if (widgetResponse.error) throw new Error(widgetResponse.error);

    let updatedSettings;
    if (widgetResponse.data) {
      updatedSettings = await db.widgetSettings.update({
        where: { id: widgetResponse.data.id, shop: shop },
        data: settings,
      });
    } else {
      const [ createResponse ] = await resolveAll([
        createWidgetSettings({
          ...settings,
          shop: shop,
        }),
      ]);
      if (createResponse.error) throw new Error(createResponse.error)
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
