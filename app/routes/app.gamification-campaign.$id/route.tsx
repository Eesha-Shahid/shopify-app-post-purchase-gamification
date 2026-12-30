import { useCallback, useEffect, useMemo, useState } from "react";
import { IRootData } from "../app";
import { HttpError, parseError } from "app/utils/error";
import { authenticate } from "app/shopify.server";
import {
  ButtonVariant,
  PageSize,
  ToneValue,
} from "app/constants/enums";
import {
  CampaignErrorState,
  GamificationCampaignForm,
  PageLayout,
  Typography,
} from "app/components";
import { JAPANESE_FONTS, STANDARD_FONTS } from "app/constants/fonts";

import {
  getShopFonts,
  getShopDetails,
  getProductsList,
  getWidgetSettings,
  deleteGamificationCampaign,
  updateGamificationCampaign,
  getGamificationCampaignById,
  getHasSubscriptions,
} from "app/api";

import {
  capitalize,
  resolveAll,
  prepareFailedResponse,
  replaceFilesForCompare,
} from "app/utils";

import {
  getShopLocalDateTimeStrings,
  fromUTCToZoned,
  toUTCDateTime,
} from "app/utils/date";

import {
  useSubmit,
  useActionData,
  useLoaderData,
  useNavigation,
  ActionFunction,
  LoaderFunction,
  LoaderFunctionArgs,
  useRouteLoaderData,
  useNavigate,
  useBlocker,
  HeadersFunction,
  useFetcher,
  useRevalidator,
  isRouteErrorResponse,
  useRouteError,
} from "react-router";

// Types
import { GamificationCampaignSchema } from "app/definitions/validators";

import {
  GamificationCampaignState,
  GamificationCampaignFormState,
} from "app/components/gamification-campaign/types";

import {
  IPrize,
  CustomFile,
  ICouponPrize,
  IGameVisuals,
  IGamificationCampaign,
} from "app/definitions/types";

// Shared default shape for Game Visuals Advanced Customisation.
// Consider moving this to a shared constants file if the create route
// also needs it, to avoid drift between the two.
const DEFAULT_GAME_VISUALS: IGameVisuals = {
  gameVisualsEnabled: false,
  backgroundImage: null,
  backgroundImageMobile: null,
  giftBoxClosedImage: null,
  giftBoxOpenImage: null,
  textFont: null,
  buttonTextFont: null,
  congratsMessageColorEnabled: false,
  congratsMessageColor: null,
  playAgainTextColorEnabled: false,
  playAgainTextColor: null,
  playAgainButtonColorEnabled: false,
  playAgainButtonColor: null,
  playAgainButtonBorderColorEnabled: false,
  playAgainButtonBorderColor: null,
};
import { boundary } from "@shopify/shopify-app-react-router/server";
import { previewGenerationQueue } from "redis/queue";
import { log } from "app/utils/logger";
import { SUPPORTED_PREVIEW_GAME_TYPES } from "app/constants";
import { BOOK_CALL_URL, SETUP_GUIDE_URL } from "app/constants/onboarding";
import { redirectToPricingPlans } from "app/utils/billing.server";
import { checkActiveSubscription } from "redis/api/shopify/billing.server";

export const loader: LoaderFunction = async ({
  params,
  request,
}: LoaderFunctionArgs) => {
  try {
    const { admin, redirect, session } = await authenticate.admin(request);

    const { id } = params;
    const numericId = Number(id);

    if (!id || isNaN(numericId)) {
      throw new HttpError("Missing or Invalid Campaign ID", 400);
    }

    const hasActiveSubscription = await checkActiveSubscription(session.shop, session.accessToken!);

    if (!hasActiveSubscription) {
      return redirectToPricingPlans(session.shop, redirect);
    }

    const [shop] = await resolveAll([getShopDetails(admin)]);
    if (shop.error) throw new Error(shop.error);

    const ianaTimezone = shop.data?.ianaTimezone ?? "UTC";

    const [products, widgetSettings, campaign, shopFonts, subscriptionPlans] =
      await resolveAll([
        getProductsList(admin),
        getWidgetSettings(session.shop),
        getGamificationCampaignById(session.shop, numericId),
        getShopFonts(admin),
        getHasSubscriptions(admin),
      ]);

    if (products.error) throw new Error(products.error);
    if (widgetSettings.error) throw new Error(widgetSettings.error);
    if (campaign.error) throw new Error(campaign.error);

    const campaignData = campaign.data;
    if (!campaignData) throw new Error("Campaign not found");
    const startZoned = fromUTCToZoned(
      campaignData.start as unknown as string,
      ianaTimezone,
    );
    const endZoned = fromUTCToZoned(
      campaignData.end as unknown as string,
      ianaTimezone,
    );

    const availableFonts = Array.from(
      new Set([
        ...STANDARD_FONTS,
        ...JAPANESE_FONTS,
        ...(shopFonts.data ?? []),
      ]),
    );

    return {
      products: products.data,
      campaign: {
        ...campaign.data,
        startDate: startZoned?.date,
        startTime: startZoned?.time,
        endDate: endZoned ? endZoned.date : null,
        endTime: endZoned ? endZoned.time : null,
      },
      settings: widgetSettings.data,
      availableFonts,
      hasSubscriptions: subscriptionPlans.data ?? false,
    };
  } catch (error) {
    const failed = prepareFailedResponse(
      error,
      "Failed to Fetch Gamification Campaign Data",
    );
    return {
      ...failed,
      campaign: null,
      products: [],
      settings: null,
      hasSubscriptions: false,
    };
  }
};

export const action: ActionFunction = async ({
  request,
  params,
}: LoaderFunctionArgs) => {
  const ctx = "gamification-campaign/:id: action";
  const { id } = params;
  const numericId = Number(id);

  const { admin, session, redirect } =
    await authenticate.admin(request);

  const formData = await request.formData();
  const formAction = formData.get("formAction");

  if (formAction === "billing") {
    return redirectToPricingPlans(session.shop, redirect);
  }

  const hasActiveSubscription = await checkActiveSubscription(
    session.shop,
    session.accessToken!,
  );
  if (!hasActiveSubscription) {
    return redirectToPricingPlans(session.shop, redirect);
  }

  const campaign: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (
      key === "prizes" ||
      key === "gameVisuals" ||
      key === "scopedResources" ||
      key === "scopeType"
    ) {
      campaign[key] = JSON.parse(value as string);
    } else if (key === "maxCredit") {
      campaign[key] = value === "null" ? null : Number(value);
    } else if (["id", "status", "gameType", "creditPerAmount"].includes(key)) {
      campaign[key] = Number(value);
    } else if (key === "setEndDate" || key === "excludePosOrders") {
      campaign[key] = value === "true";
    } else if (["startDate", "startTime", "endDate", "endTime"].includes(key)) {
      campaign[key] = value === "null" ? null : value;
    } else {
      campaign[key] = value;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { startDate, endDate, startTime, endTime, setEndDate, createdAt, formAction: _formAction,
    ianaTimezone,
    gameVisuals,
    ...rest
  } = campaign as typeof campaign & {
    gameVisuals: Omit<
      IGameVisuals,
      | "backgroundImage"
      | "backgroundImageMobile"
      | "giftBoxClosedImage"
      | "giftBoxOpenImage"
    >;
  };

  // Reconstruct each image field from its Id/Url pair. Absence of the Url
  // field means the image was removed (or never set) — resolves to null,
  // which downstream (updateGamificationCampaign) is treated as "disconnect".
  const getVisualImage = (fieldKey: string): CustomFile | null => {
    const url = formData.get(`gameVisuals${fieldKey}Url`);
    if (!url) return null;
    const idVal = formData.get(`gameVisuals${fieldKey}Id`);
    return {
      id: !idVal || idVal === "null" ? null : (idVal as string),
      url: url as unknown as File | string,
    } as CustomFile;
  };

  const resolvedGameVisuals: IGameVisuals = {
    ...gameVisuals,
    backgroundImage: getVisualImage("BackgroundImage"),
    backgroundImageMobile: getVisualImage("BackgroundImageMobile"),
    giftBoxClosedImage: getVisualImage("GiftBoxClosedImage"),
    giftBoxOpenImage: getVisualImage("GiftBoxOpenImage"),
  } as IGameVisuals;

  try {
    switch (formAction) {
      case "delete": {
        if (!numericId || isNaN(numericId)) {
          throw new HttpError("Missing or Invalid Campaign ID", 400);
        }
        const [deleteResponse] = await resolveAll([
          deleteGamificationCampaign(admin, session.shop, numericId),
        ]);
        if (deleteResponse?.error) throw new Error(deleteResponse.error);
        return redirect("/app/gamification-campaigns");
      }

      case "save": {
        const getCustomFile = (
          index: number,
        ): Omit<CustomFile, "id"> & { id: string | null } =>
          ({
            id:
              formData.get(`imageFileId[${index}]`) === "null"
                ? null
                : formData.get(`imageFileId[${index}]`),
            url: formData.get(`imageFileUrl[${index}]`) as File | string | null,
          }) as Omit<CustomFile, "id"> & { id: string | null };

        const [updateResponse] = await resolveAll([
          updateGamificationCampaign(admin, session.shop, {
            ...rest,
            ...resolvedGameVisuals,
            start: toUTCDateTime(
              campaign.startDate as string,
              campaign.startTime as string,
              ianaTimezone as string,
            ),
            end: campaign.setEndDate
              ? toUTCDateTime(
                  campaign.endDate as string,
                  campaign.endTime as string,
                  ianaTimezone as string,
                )
              : null,
            prizes: (
              campaign.prizes as (IPrize & { campaignID: number })[]
            ).map(
              (
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                { winningProbability, campaignID, winnerCount,
                  ...prize
                }: IPrize & { campaignID: number },
                index: number,
              ) => ({
                ...prize,
                message:
                  prize.message === "" ? null : (prize.message as string),
                discountCode:
                  prize.type === 1 &&
                  (prize as ICouponPrize).couponMode !== "AUTO_GENERATE"
                    ? (prize as ICouponPrize).discountCode
                    : null,
                couponMode:
                  prize.type === 1 ? (prize as ICouponPrize).couponMode : null,
                couponAutoGenerate:
                  prize.type === 1 &&
                  (prize as ICouponPrize).couponMode === "AUTO_GENERATE"
                    ? (prize as ICouponPrize).couponAutoGenerate
                    : null,
                winningProbabilityMode: winningProbability.mode,
                winningProbabilityValue: winningProbability.value,
                imageFile: getCustomFile(index),
              }),
            ),
          } as unknown as Omit<
            IGamificationCampaign,
            "startDate" | "startTime" | "endDate" | "endTime" | "prizes"
          > & {
            prizes: (Omit<IPrize, "winningProbability"> & {
              winningProbabilityMode: number;
              winningProbabilityValue: number;
            })[];
          }),
        ]);
        if (updateResponse?.error) throw new Error(updateResponse.error);

        // Fire-and-forget — generates a preview screenshot whenever visuals
        // are enabled, not blocking the save response. The worker checks
        // for the campaign itself and skips cleanly if it's gone by the
        // time the job runs.

        const shouldRegeneratePreview =
          resolvedGameVisuals.gameVisualsEnabled &&
          (campaign.gameType as number) in SUPPORTED_PREVIEW_GAME_TYPES &&
          campaign.status === 1 &&
          updateResponse.data?.visualsRelevantToPreviewChanged;

        log(
          ctx,
          `Checking if preview generation is needed for campaign ${numericId}`,
          { gameVisualsEnabled: resolvedGameVisuals.gameVisualsEnabled },
        );
        if (shouldRegeneratePreview) {
          log(ctx, `Enqueuing preview generation for campaign ${numericId}`);
          await previewGenerationQueue.add(
            "generate-preview",
            { shop: session.shop, campaignId: numericId },
            {
              jobId: `preview-${session.shop}-${numericId}-${Date.now()}`,
              attempts: 3,
              backoff: { type: "exponential", delay: 5000 },
            },
          );
          log(ctx, `Enqueued preview generation for campaign ${numericId}`);
        }

        return {
          success: true,
          message: updateResponse?.message,
          timestamp: Date.now(),
        };
      }
    }
  } catch (error) {
    if (error instanceof Response) throw error;
    return prepareFailedResponse(
      error,
      `Failed to ${capitalize(formData.get("formAction") as string)} Gamification Campaign`,
    );
  }
};

export default function GamificationCampaign() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const submit = useSubmit();
  const isSubmitting = navigation.state === "submitting";
  const isSaving =
    isSubmitting && navigation.formData?.get("formAction") === "save";
  const isDeleting =
    isSubmitting && navigation.formData?.get("formAction") === "delete";
  const actionData = useActionData<{
    error?: string;
    success: boolean;
    message: string;
    timestamp?: number;
  }>();

  const loaderData = useLoaderData<{
    campaign: IGamificationCampaign | null;
    availableFonts: string[];
    error?: string;
  }>();
  const { campaign, availableFonts, error: loadError } = loaderData ?? {};

  const fetcher = useFetcher();
  const isLoading = fetcher.state === "submitting";
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  const rootData = useRouteLoaderData("routes/app") as IRootData | undefined;
  const hasUsageSubscription = rootData?.hasUsageSubscription ?? false;
  const ianaTimezone = rootData?.ianaTimezone ?? "UTC";

  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const {
    gameVisualsEnabled,
    backgroundImage,
    backgroundImageMobile,
    giftBoxClosedImage,
    giftBoxOpenImage,
    textFont,
    buttonTextFont,
    congratsMessageColorEnabled,
    congratsMessageColor,
    playAgainTextColorEnabled,
    playAgainTextColor,
    playAgainButtonColorEnabled,
    playAgainButtonColor,
    playAgainButtonBorderColorEnabled,
    playAgainButtonBorderColor,
    ...campaignWithoutVisuals
  } = (campaign ?? {}) as IGamificationCampaign;

  const [editedData, setEditedData] =
    useState<GamificationCampaignFormState | null>(
      campaign
        ? ({
            ...campaignWithoutVisuals,
            endDate:
              campaign && campaign.endDate ? campaign.endDate : now.dateStr,
            endTime: campaign && campaign.end ? campaign.endTime : now.timeStr,
            setEndDate: Boolean(campaign.endDate && campaign.endTime),
            gameVisuals: {
              ...DEFAULT_GAME_VISUALS,
              gameVisualsEnabled: gameVisualsEnabled ?? false,
              backgroundImage: backgroundImage ?? null,
              backgroundImageMobile: backgroundImageMobile ?? null,
              giftBoxClosedImage: giftBoxClosedImage ?? null,
              giftBoxOpenImage: giftBoxOpenImage ?? null,
              textFont: textFont ?? null,
              buttonTextFont: buttonTextFont ?? null,
              congratsMessageColorEnabled: congratsMessageColorEnabled ?? false,
              congratsMessageColor: congratsMessageColor ?? null,
              playAgainTextColorEnabled: playAgainTextColorEnabled ?? false,
              playAgainTextColor: playAgainTextColor ?? null,
              playAgainButtonColorEnabled: playAgainButtonColorEnabled ?? false,
              playAgainButtonColor: playAgainButtonColor ?? null,
              playAgainButtonBorderColorEnabled:
                playAgainButtonBorderColorEnabled ?? false,
              playAgainButtonBorderColor: playAgainButtonBorderColor ?? null,
            },
          } as GamificationCampaignFormState)
        : null,
    );

  const [state, setState] = useState<GamificationCampaignState>({
    initialData: editedData,
    validation: null,
    modalVisibility: false,
    bannerState: {
      content: null,
      visible: false,
    },
  });

  const isDirty = useMemo(
    () =>
      JSON.stringify(replaceFilesForCompare(editedData)) !==
      JSON.stringify(replaceFilesForCompare(state.initialData)),
    [editedData, state.initialData],
  );

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state === "blocked") {
      const openBtn = document.getElementById(
        "open-unsaved-modal",
      ) as HTMLElement | null;
      openBtn?.click();
    }
  }, [blocker.state]);

  const handleChange = useCallback(
    (value: unknown, fieldName: keyof GamificationCampaignState | string) => {
      if (fieldName.includes(".")) {
        const [parent, child] = fieldName.split(".") as [
          keyof GamificationCampaignState,
          string,
        ];
        setState((prev) => ({
          ...prev,
          [parent]: {
            ...(prev[parent] as unknown as Record<string, unknown>),
            [child]: value,
          },
        }));
      } else {
        setState((prev) => ({ ...prev, [fieldName]: value }));
      }
    },
    [],
  );

  const handleSubmit = () => {
    const validation = GamificationCampaignSchema.safeParse(editedData);
    if (!validation.success) {
      handleChange(validation, "validation");
      const errorPayload = parseError(validation);
      const { error } = errorPayload;
      if (typeof shopify !== "undefined") {
        shopify.toast.show(`Couldn’t save. ${error}`, {
          duration: 5000,
          isError: true,
        });
      }
      return;
    }

    const formData = new FormData();
    formData.append("formAction", "save");
    for (const [key, value] of Object.entries(
      editedData as GamificationCampaignFormState,
    )) {
      if (
        key === "gameVisuals" ||
        key === "scopedResources" ||
        key === "scopeType"
      )
        continue; // handled separately below
      if (value instanceof File) {
        formData.append(
          key,
          (value as unknown as { url: string }).url as string,
        );
      } else if (Array.isArray(value) && typeof value[0] === "object") {
        formData.append(key, JSON.stringify(value));
      } else {
        formData.append(key, value);
      }
    }
    formData.append("ianaTimezone", ianaTimezone);

    const {
      backgroundImage,
      backgroundImageMobile,
      giftBoxClosedImage,
      giftBoxOpenImage,
      ...gameVisualsRest
    } = editedData!.gameVisuals;
    formData.append("gameVisuals", JSON.stringify(gameVisualsRest));
    formData.append(
      "scopedResources",
      JSON.stringify(editedData!.scopedResources ?? []),
    );
    formData.append(
      "scopeType",
      JSON.stringify(editedData!.scopeType ?? "ALL"),
    );

    const appendVisualImage = (fieldKey: string, image: CustomFile | null) => {
      if (!image || !image.url) return; // removed/never set -> absent, resolves to null server-side
      formData.append(`gameVisuals${fieldKey}Id`, image.id ?? "null");
      formData.append(`gameVisuals${fieldKey}Url`, image.url as Blob | string);
    };
    appendVisualImage("BackgroundImage", backgroundImage);
    appendVisualImage("BackgroundImageMobile", backgroundImageMobile);
    appendVisualImage("GiftBoxClosedImage", giftBoxClosedImage);
    appendVisualImage("GiftBoxOpenImage", giftBoxOpenImage);

    editedData?.prizes.forEach((prize, index) => {
      const file = prize.imageFile as CustomFile;
      const fileId = file ? file.id : null;
      const fileUrl = file ? file.url : null;
      if (fileUrl) {
        formData.append(`imageFileId[${index}]`, fileId as string);
        formData.append(`imageFileUrl[${index}]`, fileUrl as Blob);
      }
    });
    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  const handleDelete = () => {
    const formData = new FormData();
    formData.append("formAction", "delete");
    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  const handleDiscard = () => {
    navigate("/app/gamification-campaigns");
  };

  const handleHide = () => {
    if (blocker.state === "blocked") blocker.reset();
  };

  useEffect(() => {
    if (actionData?.success) {
      if (typeof shopify !== "undefined") {
        shopify.toast.show(actionData.message, {
          duration: 5000,
        });
      }
      setState((prev) => ({
        ...prev,
        initialData: editedData,
      }));
    } else if (actionData?.error) {
      if (typeof shopify !== "undefined") {
        shopify.toast.show(`Couldn’t save. ${actionData?.error}`, {
          duration: 5000,
          isError: true,
        });
      }
      handleChange(
        {
          content: actionData.error as string,
          visible: true,
        },
        "bannerState",
      );

      const timeout = setTimeout(() => {
        handleChange(
          {
            content: null,
            visible: false,
          },
          "bannerState",
        );
      }, 5000);

      return () => clearTimeout(timeout);
    }
  }, [actionData?.timestamp]);

  const actions = {
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: () => handleSubmit(),
      loading: isSaving,
      disabled: !isDirty || isDeleting,
    },
    secondary: [
      {
        content: "Discard",
        accessibilityLabel: "Discard action label",
        onClick: () => handleDiscard(),
        disabled: isSaving || isDeleting || !isDirty,
      },
      {
        content: "Delete",
        tone: ToneValue.Critical as "critical",
        accessibilityLabel: "Delete action label",
        commandFor: "delete-modal",
        loading: isDeleting,
        disabled: isSaving,
      },
    ],
  };

  const AccessRestricted = () => (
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
            <s-box maxInlineSize="200px" maxBlockSize="200px" overflow="hidden">
              <s-image
                alt="Access denied icon"
                src="https://cdn-icons-png.flaticon.com/512/10309/10309213.png"
                aspectRatio="16/9"
                objectFit="contain"
                inlineSize="fill"
              />
            </s-box>
            <Typography type="heading" text="Access Restricted" size="base" />
            <s-stack direction="block" alignItems="center" rowGap="small">
              <s-text>
                This page is inaccessible because your account does not have an
                active subscription.
              </s-text>
              {!isClient ? (
                <s-button variant={ButtonVariant.Primary} disabled>
                  Loading…
                </s-button>
              ) : (
                <fetcher.Form method="post">
                  <input type="hidden" name="formAction" value="billing" />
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

  if (!hasUsageSubscription) {
    return <AccessRestricted />;
  }

  if (loadError || !campaign) {
    return (
      <CampaignErrorState
        heading={
          !campaign && !loadError
            ? "Campaign not found"
            : "Couldn't load this campaign"
        }
        message={
          loadError ??
          "This campaign may have been deleted or doesn't exist. Go back to your campaign list to continue."
        }
        onBack={() => navigate("/app/gamification-campaigns")}
      />
    );
  }

  if (!editedData) return null;

  return (
    <PageLayout
      title="Gamification Post Purchase Campaign"
      showFooterPrimaryAction
      primaryAction={actions.primary}
      secondaryAction={actions.secondary}
    >
      <s-text color="subdued">
        Need help creating your Spend &amp; Win campaign?{" "}
        <a
          href={SETUP_GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#2F6CFF" }}
        >
          View Setup Guide ↗
        </a>
        {" | "}
        <a
          href={BOOK_CALL_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#2F6CFF" }}
        >
          Book a Free Setup Call ↗
        </a>
      </s-text>

      <GamificationCampaignForm
        data={editedData ?? []}
        setData={
          setEditedData as React.Dispatch<
            React.SetStateAction<GamificationCampaignFormState>
          >
        }
        bannerState={state.bannerState}
        setBannerState={(value) => handleChange(value, "bannerState")}
        validation={state.validation}
        onBack={handleDiscard}
        availableFonts={availableFonts}
      />
      <s-modal id="delete-modal" heading={`Delete Campaign`}>
        <s-text>{`Are you sure you want to delete this campaign? This action cannot be undone.`}</s-text>
        <s-button
          slot="secondary-actions"
          commandFor="delete-modal"
          command="--hide"
        >
          Close
        </s-button>
        <s-button
          slot="primary-action"
          variant={ButtonVariant.Primary}
          tone={ToneValue.Critical}
          commandFor="delete-modal"
          command="--hide"
          onClick={() => handleDelete()}
        >
          Delete
        </s-button>
      </s-modal>
      <div style={{ display: "none" }}>
        <s-button
          id="open-unsaved-modal"
          commandFor="unsaved-modal-settings"
          command="--show"
        />
      </div>
      <s-modal
        id="unsaved-modal-settings"
        heading="Unsaved Changes"
        onHide={handleHide}
      >
        <s-text>
          You have unsaved changes. If you leave now, your changes will be lost.
          Are you sure you want to continue without saving?
        </s-text>
        <s-button
          slot="secondary-actions"
          commandFor="unsaved-modal-settings"
          command="--hide"
          onClick={handleHide}
        >
          Cancel
        </s-button>
        <s-button
          slot="primary-action"
          tone={ToneValue.Critical}
          variant={ButtonVariant.Primary}
          commandFor="unsaved-modal-settings"
          command="--hide"
          onClick={() => {
            if (blocker.state === "blocked") {
              blocker.proceed();
            } else {
              handleDiscard();
            }
          }}
        >
          Leave
        </s-button>
      </s-modal>
    </PageLayout>
  );
}

export function ErrorBoundary() {
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const error = useRouteError();

  // This route defines its own boundary, so it intercepts
  // the bounce before it ever reaches the parent's fix. Must be checked
  // here before any hooks below, so the script actually executes
  // instead of getting swallowed as plain error text.
  if (isRouteErrorResponse(error) && error.status === 200) {
    return boundary.error(error);
  }

  console.error("GamificationCampaign route error:", error);

  const isNotFound =
    isRouteErrorResponse(error) &&
    (error.status === 404 || error.status === 400);

  return (
    <CampaignErrorState
      heading={isNotFound ? "Campaign not found" : "Something went wrong"}
      message={
        isNotFound
          ? "This campaign may have been deleted or doesn't exist. Go back to your campaign list to continue."
          : "We couldn't load this campaign. Try again, or go back to your campaign list."
      }
      onRetry={() => revalidator.revalidate()}
      isRetrying={revalidator.state === "loading"}
      retryDisabled={isNotFound}
      onBack={() => navigate("/app/gamification-campaigns")}
    />
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
