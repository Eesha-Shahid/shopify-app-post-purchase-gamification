import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getShopLocalDateTimeStrings,
  prepareFailedResponse,
  resolveAll,
  toDateTime,
} from "app/utils";
import {
  ActionFunction,
  LoaderFunction,
  LoaderFunctionArgs,
  useActionData,
  useBeforeUnload,
  useNavigate,
  useNavigation,
  useRouteLoaderData,
  useSubmit,
} from "react-router";
import {
  GamificationCampaignFormState,
  GamificationCampaignState,
} from "app/components/gamification-campaign/types";
import {
  CustomFile,
  ICouponPrize,
  IGamificationCampaign,
  IPrize,
} from "app/definitions/types";
import { GamificationCampaignForm, PageLayout } from "app/components";
import {
  createGamificationCampaign,
  getProductsList,
  getWidgetSettings,
} from "app/api";
import { GamificationCampaignSchema } from "app/definitions/validators";
import { authenticate } from "app/shopify.server";
import { ButtonVariant, ToneValue } from "app/constants/enums";
import { IRootData } from "../app";
import { defaultSettings, SettingsData } from "../app.settings/route";

export const loader: LoaderFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  try {
    const [products, widgetSettings] = await resolveAll([
      getProductsList(admin),
      getWidgetSettings(session.shop),
    ]);
    if (products.error) throw new Error(products.error);
    if (widgetSettings.error) throw new Error(widgetSettings.error);

    const settings: SettingsData = widgetSettings.data ?? defaultSettings;
    return { products: products.data, settings };
  } catch (error) {
    return { error };
  }
};

export const action: ActionFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  try {
    console.log("in action");
    const { admin, redirect, session } = await authenticate.admin(request);
    const formData = await request.formData();

    let campaign: Record<string, any> = {};
    for (const [key, value] of formData.entries()) {
      if (key === "prizes") {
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

    console.log({ campaign });

    const { id, startDate, endDate, startTime, endTime, setEndDate, ...rest } =
      campaign;

    const [response] = await resolveAll([
      createGamificationCampaign(admin, session.shop, {
        ...rest,
        start: toDateTime(campaign.startDate, campaign.startTime),
        end: campaign.setEndDate
          ? toDateTime(campaign.endDate, campaign.endTime)
          : null,
        prizes: campaign.prizes.map(
          ({ id, winningProbability, ...prize }: any, index: number) => ({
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
      }),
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
  const actionData = useActionData();
  const { ianaTimezone } = useRouteLoaderData("routes/app") as IRootData;

  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());

  const [formState, setFormState] = useState<GamificationCampaignFormState>({
    name: "",
    status: 1,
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

  // For handling navigation in case of DIRTY
  // const [pendingBlocker, setPendingBlocker] = useState<ReturnType<
  //   typeof useBlocker
  // > | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(formState) !== JSON.stringify(state.initialData),
    [formState, state.initialData],
  );

  // Block internal navigation
  // const blocker = useBlocker(isDirty);
  // useEffect(() => {
  //   if (blocker.state === "blocked") {
  //     setPendingBlocker(blocker);

  //     const openBtn = document.getElementById("open-unsaved-modal") as any;
  //     openBtn?.click();
  //   }
  // }, [blocker]);

  // Warn on browser unload
  useBeforeUnload((event) => {
    if (isDirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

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
            ...(prev[parent] as any),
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
      shopify.toast.show(
        validation.error.toString(),
        {
          duration: 3000,
          isError: true,
        },
      );
      shopify.toast.show(
        "Couldn’t save. Please fix the errors on the page and try again.",
        {
          duration: 3000,
          isError: true,
        },
      );
      return;
    }

    const formData = new FormData();
    for (const [key, value] of Object.entries(formState)) {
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
    if (isDirty) {
      const openBtn = document.getElementById("open-unsaved-modal") as any;
      openBtn?.click();
    } else {
      navigate("/app/gamification-campaigns");
    }
  };

  useEffect(() => {
    if (actionData?.error) {
      shopify.toast.show(
        "Couldn’t save. Please fix the errors on the page and try again.",
        {
          duration: 3000,
          isError: true,
        },
      );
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
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [actionData.error]);

  const actions = {
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: () => handleSubmit(),
      loading: isSubmitting,
      disabled: !isDirty,
    },
    secondary: {
      content: "Discard",
      accessibilityLabel: "Discard action label",
      onClick: () => handleDiscard(),
      disabled: !isDirty,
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
        isSubmitting={isSubmitting}
        bannerState={state.bannerState}
        setBannerState={(value) => handleChange(value, "bannerState")}
        validation={state.validation}
      />
      <div style={{ display: "none" }}>
        <s-button
          id="open-unsaved-modal"
          commandFor="unsaved-modal-settings"
          command="--show"
        />
      </div>
      <s-modal id="unsaved-modal-settings" heading="Unsaved Changes">
        <s-text>
          You have unsaved changes. If you leave now, your changes will be lost.
          Are you sure you want to continue without saving?
        </s-text>
        <s-button
          slot="secondary-actions"
          commandFor="unsaved-modal-settings"
          command="--hide"
        >
          Cancel
        </s-button>
        <s-button
          slot="primary-action"
          tone={ToneValue.Critical}
          variant={ButtonVariant.Primary}
          onClick={() => navigate("/app/gamification-campaigns")}
          commandFor="unsaved-modal-settings"
          command="--hide"
        >
          Leave
        </s-button>
      </s-modal>
    </PageLayout>
  );
}
