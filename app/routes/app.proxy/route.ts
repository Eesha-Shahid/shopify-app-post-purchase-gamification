import {
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";

// Types
import type { LoaderFunction, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../../shopify.server";
import {
  getWidgetSettings,
  getCustomerGameData,
  getGamificationCampaignById,
  getActiveGamificationCampaign,
  calculateScopedCartProgress,
  upsertThemeCompatibility,
} from "app/api";
import { BlockHandle } from "app/constants/enums";
import { error, log } from "app/utils/logger";
import { IPrize } from "app/definitions/types";

export const loader: LoaderFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  const baseCtx = "proxy.tsx ";
  const { admin, session, storefront } =
    await authenticate.public.appProxy(request);
  // log(ctx, "Incoming App Proxy Request", {
  //   shop: session?.shop,
  //   host: request.headers.get("host"),
  // });

  if (!session || !storefront) {
    log(baseCtx, "Unauthorized App Proxy Request", {
      shop: session?.shop ?? "unknown",
      host: request.headers.get("host"),
    });
    return prepareFailedResponse("You are not authorized", null, 401);
  }

  const ctx = `${baseCtx} | ${session.shop}`;
  const url = new URL(request.url);
  const blockID = url.searchParams.get("block");

  if (!blockID) {
    log(ctx, "Missing Block Type", {
      blockID,
    });
    return prepareFailedResponse("Missing Block Type", null, 400);
  }

  const match = Object.values(BlockHandle).find((handle) =>
    blockID.includes(handle),
  );

  const errMsg = `Failed To Fetch ${
    match === BlockHandle.GameBar
      ? "Customer Game"
      : BlockHandle.IconWidget
        ? "Icon Widget"
        : BlockHandle.CartProgress
          ? "Cart Progress"
          : "Theme Ping"
  } 
    Data`;

  try {
    switch (match) {
      case BlockHandle.GameBar: {
        // logged_in_customer_id is set by Shopify itself, server-side, as
        // part of the signed app-proxy query string — unlike `id`, it
        // can't be supplied/spoofed by the caller without breaking the
        // proxy's HMAC signature, which authenticate.public.appProxy
        // already verified above.
        const customerID = url.searchParams.get("logged_in_customer_id");
        if (!customerID) {
          log(ctx, "Customer Not Logged In", {
            customerID,
          });
          return prepareSuccessResponse(null, "Customer not logged in!");
        }

        const [response] = await resolveAll([
          getCustomerGameData(session?.shop, Number(customerID)),
        ]);
        if (response.error) throw new Error(response.error);

        return prepareSuccessResponse(
          response.data,
          "Customer Game Data Fetched Successfully",
        );
      }
      case BlockHandle.IconWidget: {
        const [activeCampaign, widgetResponse] = await resolveAll([
          getActiveGamificationCampaign(session.shop),
          getWidgetSettings(session.shop),
        ]);

        if (activeCampaign.error) throw new Error(activeCampaign.error);
        if (widgetResponse.error) throw new Error(widgetResponse.error);

        const settings = {
          ...widgetResponse.data,
          iconDisplay: widgetResponse.data.iconDisplay === "enabled",
        };

        if (activeCampaign.data) {
          const [campaign] = await resolveAll([
            getGamificationCampaignById(session.shop, activeCampaign.data.id),
          ]);
          if (campaign.error) throw new Error(campaign.error);
          return prepareSuccessResponse(
            {
              gameDetails: {
                creditPerAmount: campaign.data.creditPerAmount,
                scopedResources: campaign.data.scopedResources ?? null,
                scopeType: campaign.data.scopeType,
                prizes: campaign.data.prizes.map((prize: IPrize) => ({
                  id: prize.id,
                  name: prize.name,
                  type: prize.type,
                  imageFile: prize.imageFile,
                })),
              },
              settings,
            },
            "Icon Widget Data Fetched Successfully.",
          );
        }
        return prepareSuccessResponse(
          { gameDetails: null, settings },
          "No Active Campaign Currently",
        );
      }
      case BlockHandle.CartProgress: {
        const [activeCampaign] = await resolveAll([
          getActiveGamificationCampaign(session.shop),
        ]);
        if (activeCampaign.error) throw new Error(activeCampaign.error);

        if (!activeCampaign.data) {
          return prepareSuccessResponse(null, "No Active Campaign Currently");
        }

        const lineItemsParam = url.searchParams.get("lineItems");
        if (lineItemsParam) {
          if (!admin) {
            return prepareFailedResponse("You are not authorized", null, 401);
          }

          let lineItems;
          try {
            lineItems = JSON.parse(lineItemsParam);
          } catch {
            return prepareFailedResponse("Invalid lineItems", null, 400);
          }

          const progress = await calculateScopedCartProgress(
            admin,
            session.shop,
            lineItems,
          );
          return prepareSuccessResponse(
            progress,
            "Cart Progress Calculated Successfully",
          );
        }

        return prepareSuccessResponse(
          { creditPerAmount: activeCampaign.data.creditPerAmount },
          "Cart Progress Data Fetched Successfully",
        );
      }
      case BlockHandle.ThemePing: {
        const found = url.searchParams.get("found") === "true";
        const themeId = url.searchParams.get("themeId") || null;
        const themeName = url.searchParams.get("themeName") || null;

        if (!themeId) {
          return prepareFailedResponse("Missing themeId", null, 400);
        }

        await upsertThemeCompatibility(session.shop, themeId, {
          status: found ? "COMPATIBLE" : "NOT_COMPATIBLE",
          themeName,
        });

        return prepareSuccessResponse(null, "Theme Compatibility Recorded");
      }
      case BlockHandle.CartProgress: {
        const [activeCampaign] = await resolveAll([
          getActiveGamificationCampaign(session.shop),
        ]);
        if (activeCampaign.error) throw new Error(activeCampaign.error);

        if (!activeCampaign.data) {
          return prepareSuccessResponse(null, "No Active Campaign Currently");
        }

        return prepareSuccessResponse(
          { creditPerAmount: activeCampaign.data.creditPerAmount },
          "Cart Progress Data Fetched Successfully",
        );
      }
      default:
        error(ctx, errMsg, `"Unknown Block Type" ${400} ${getStatusText(400)}`);
        return prepareFailedResponse("Unknown Block Type", null, 400);
    }
  } catch (err) {
    log(ctx, errMsg, {
      error: err instanceof Error ? err.message : String(err),
    });
    error(ctx, errMsg, `${err} ${500} ${getStatusText(500)}`);
    return prepareFailedResponse(err, errMsg);
  }
};
