import { useCallback, useEffect, useMemo, useState } from "react";
import { GamificationCampaignForm, PageLayout } from "app/components";
import { GamificationCampaignSchema } from "app/definitions/validators";
import { authenticate } from "app/shopify.server";
import { defaultSettings, SettingsData } from "../app.settings/route";
import { parseError } from "app/utils/error";

import {
  getProductsList,
  getWidgetSettings,
  createGamificationCampaign,
  getShopFonts,
} from "app/api";

import { resolveAll, prepareFailedResponse } from "app/utils";

import { getShopLocalDateTimeStrings, toUTCDateTime } from "app/utils/date";

import {
  useSubmit,
  useBlocker,
  useNavigate,
  useNavigation,
  useActionData,
  ActionFunction,
  LoaderFunction,
  LoaderFunctionArgs,
  useRouteLoaderData,
  useLoaderData,
} from "react-router";

// Types
import { IRootData } from "../app";
import { ButtonVariant, ToneValue } from "app/constants/enums";
import {
  GamificationCampaignState,
  GamificationCampaignFormState,
} from "app/components/gamification-campaign/types";
import {
  IPrize,
  CustomFile,
  ICouponPrize,
  IGamificationCampaign,
  IGameVisuals,
} from "app/definitions/types";
import { JAPANESE_FONTS, STANDARD_FONTS } from "app/constants/fonts";

export const loader: LoaderFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  try {
    const [products, widgetSettings, shopFonts] = await resolveAll([
      getProductsList(admin),
      getWidgetSettings(session.shop),
      getShopFonts(admin),
    ]);
    if (products.error) throw new Error(products.error);
    if (widgetSettings.error) throw new Error(widgetSettings.error);

    const settings: SettingsData = widgetSettings.data ?? defaultSettings;
    const availableFonts = Array.from(
      new Set([
        ...STANDARD_FONTS,
        ...JAPANESE_FONTS,
        ...(shopFonts.data ?? []),
      ]),
    );

    return { products: products.data, settings, availableFonts };
  } catch (error) {
    return { error };
  }
};

export const action: ActionFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  try {
    const { admin, redirect, session } = await authenticate.admin(request);
    const formData = await request.formData();

    const campaign: Record<string, unknown> = {};
    for (const [key, value] of formData.entries()) {
      if (key === "prizes" || key === "gameVisuals") {
        campaign[key] = JSON.parse(value as string);
      } else if (["status", "gameType", "creditPerAmount"].includes(key)) {
        campaign[key] = Number(value);
      } else if (key === "setEndDate") {
        campaign[key] = value === "true";
      } else if (
        ["startDate", "startTime", "endDate", "endTime"].includes(key)
      ) {
        campaign[key] = value === "null" ? null : value;
      } else {
        campaign[key] = value;
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, startDate, endDate, startTime, endTime, setEndDate,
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

    // Re-attach the 4 image fields from their own FormData entries —
    // File objects don't survive JSON.stringify, so they were sent separately.
    const resolvedGameVisuals: IGameVisuals = {
      ...gameVisuals,
      backgroundImage: formData.get("gameVisualsBackgroundImage")
        ? { id: null, url: formData.get("gameVisualsBackgroundImage") as File }
        : null,
      backgroundImageMobile: formData.get("gameVisualsBackgroundImageMobile")
        ? {
            id: null,
            url: formData.get("gameVisualsBackgroundImageMobile") as File,
          }
        : null,
      giftBoxClosedImage: formData.get("gameVisualsGiftBoxClosedImage")
        ? {
            id: null,
            url: formData.get("gameVisualsGiftBoxClosedImage") as File,
          }
        : null,
      giftBoxOpenImage: formData.get("gameVisualsGiftBoxOpenImage")
        ? { id: null, url: formData.get("gameVisualsGiftBoxOpenImage") as File }
        : null,
    } as IGameVisuals;

    const [response] = await resolveAll([
      createGamificationCampaign(
        admin,
        session.shop,
        ianaTimezone as string,
        {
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
          prizes: (campaign.prizes as IPrize[]).map(
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            ({ id, winningProbability, ...prize }: IPrize, index: number) => ({
              ...prize,
              message:
                prize.message === "" ? undefined : (prize.message as string),
              discountCode:
                prize.type === 1 ? (prize as ICouponPrize).discountCode : null,
              winningProbabilityMode: winningProbability.mode,
              winningProbabilityValue: winningProbability.value,
              imageFile: {
                id: null,
                url: formData.get(`imageFiles[${index}]`) as File,
              },
            }),
          ),
        } as unknown as Omit<
          IGamificationCampaign,
          "id" | "startDate" | "startTime" | "endDate" | "endTime" | "prizes"
        > & {
          prizes: (Omit<IPrize, "winningProbability"> & {
            winningProbabilityMode: number;
            winningProbabilityValue: number;
          })[];
        },
      ),
    ]);

    if (response.error) {
      throw new Error(response.error);
    }

    return redirect("/app/gamification-campaigns");
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Create Gamification Campaign",
    );
  }
};

export default function CreateGammifcationCampaign() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const submit = useSubmit();
  const isSubmitting = navigation.state === "submitting";
  const isSaving =
    isSubmitting && navigation.formData?.get("formAction") === "save";
  const actionData = useActionData<{ error?: string; timestamp?: number }>();
  const { availableFonts } = useLoaderData<{ availableFonts: string[] }>();
  const { ianaTimezone } = useRouteLoaderData("routes/app") as IRootData;

  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());

  const [formState, setFormState] = useState<GamificationCampaignFormState>({
    name: "",
    status: 2,
    gameType: 1,
    creditPerAmount: null,
    startDate: now.dateStr,
    startTime: now.timeStr,
    endDate: now.dateStr,
    endTime: now.timeStr,
    setEndDate: false,
    playCount: 0,
    prizes: [
      {
        id: 1,
        name: "",
        type: 1,
        discountCode: "",
        message: "",
        products: [],
        winningProbability: {
          mode: 1,
          value: null,
        },
        imageFile: {
          id: null,
          url: null,
        },
      },
    ] as IPrize[],
    gameVisuals: {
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
    } as IGameVisuals,
  });

  const [state, setState] = useState<GamificationCampaignState>({
    initialData: formState,
    validation: null,
    modalVisibility: false,
    bannerState: {
      content: null,
      visible: false,
    },
  });

  const isDirty = useMemo(
    () => JSON.stringify(formState) !== JSON.stringify(state.initialData),
    [formState, state.initialData],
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
    const validation = GamificationCampaignSchema.safeParse(formState);
    if (!validation.success) {
      handleChange(validation, "validation");
      const errorPayload = parseError(validation);
      const { error } = errorPayload;
      shopify.toast.show(`Couldn’t save. ${error}`, {
        duration: 5000,
        isError: true,
      });
      return;
    }

    const formData = new FormData();
    formData.append("formAction", "save");
    formData.append("ianaTimezone", ianaTimezone);

    for (const [key, value] of Object.entries(formState)) {
      if (key === "gameVisuals") continue; // handled separately below
      if (value === null || value === undefined) {
        formData.append(key, "null");
      } else if (typeof value === "object" && !Array.isArray(value)) {
        formData.append(key, JSON.stringify(value));
      } else if (Array.isArray(value)) {
        formData.append(key, JSON.stringify(value));
      } else {
        formData.append(key, String(value));
      }
    }

    const {
      backgroundImage,
      backgroundImageMobile,
      giftBoxClosedImage,
      giftBoxOpenImage,
      ...gameVisualsRest
    } = formState.gameVisuals;
    formData.append("gameVisuals", JSON.stringify(gameVisualsRest));

    if (backgroundImage?.url instanceof File)
      formData.append("gameVisualsBackgroundImage", backgroundImage.url);
    if (backgroundImageMobile?.url instanceof File)
      formData.append(
        "gameVisualsBackgroundImageMobile",
        backgroundImageMobile.url,
      );
    if (giftBoxClosedImage?.url instanceof File)
      formData.append("gameVisualsGiftBoxClosedImage", giftBoxClosedImage.url);
    if (giftBoxOpenImage?.url instanceof File)
      formData.append("gameVisualsGiftBoxOpenImage", giftBoxOpenImage.url);

    formState.prizes.forEach((prize, index) => {
      const fileUrl = prize.imageFile
        ? (prize.imageFile as CustomFile).url
        : null;
      if (fileUrl) {
        formData.append(`imageFiles[${index}]`, fileUrl as Blob);
      }
    });

    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  const handleDiscard = () => {
    navigate("/app/gamification-campaigns");
  };

  const handleHide = () => {
    if (blocker.state === "blocked") blocker.reset();
  };

  useEffect(() => {
    if (!actionData?.error) return;

    shopify.toast.show(`Couldn’t save. ${actionData?.error}`, {
      duration: 5000,
      isError: true,
    });

    handleChange(
      {
        content: actionData.error,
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
  }, [actionData?.timestamp]);

  const actions = {
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: () => handleSubmit(),
      loading: isSaving,
      disabled: !isDirty,
    },
    secondary: {
      content: "Discard",
      accessibilityLabel: "Discard action label",
      onClick: () => handleDiscard(),
      disabled: isSaving || !isDirty,
    },
  };

  return (
    <PageLayout
      title="Gamification Post Purchase Campaign"
      showFooterPrimaryAction
      primaryAction={actions.primary}
      secondaryAction={actions.secondary}
    >
      <GamificationCampaignForm
        data={formState}
        setData={setFormState}
        availableFonts={availableFonts}
        bannerState={state.bannerState}
        setBannerState={(value) => handleChange(value, "bannerState")}
        validation={state.validation}
        onBack={handleDiscard}
      />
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
