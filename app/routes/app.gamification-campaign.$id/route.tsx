import { useCallback, useEffect, useMemo, useState } from "react";
import { IRootData } from "../app";
import { HttpError } from "app/utils/error";
import { authenticate } from "app/shopify.server";
import { ButtonVariant, ToneValue } from "app/constants/enums";
import { GamificationCampaignForm, PageLayout } from "app/components";

import {
  getProductsList,
  getWidgetSettings,
  deleteGamificationCampaign,
  updateGamificationCampaign,
  getGamificationCampaignById,
} from "app/api";

import {
  capitalize,
  resolveAll,
  toDateTime,
  parseDateTime,
  prepareFailedResponse,
  getShopLocalDateTimeStrings,
  parseError,
} from "app/utils";

import {
  useSubmit,
  useActionData,
  useLoaderData,
  useNavigation,
  ActionFunction,
  LoaderFunction,
  LoaderFunctionArgs,
  useRouteLoaderData,
  useBeforeUnload,
  useNavigate,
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
  IGamificationCampaign,
} from "app/definitions/types";

export const loader: LoaderFunction = async ({
  params,
  request,
}: LoaderFunctionArgs) => {
  try {
    const { id } = params;
    const numericId = Number(id);

    if (!id || isNaN(numericId)) {
      throw new HttpError("Missing or Invalid Campaign ID", 400);
    }

    const { admin, session } = await authenticate.admin(request);

    const [products, widgetSettings, campaign] = await resolveAll([
      getProductsList(admin),
      getWidgetSettings(session.shop),
      getGamificationCampaignById(numericId, session.shop),
    ]);

    if (products.error) throw new Error(products.error);
    if (widgetSettings.error) throw new Error(widgetSettings.error);
    if (campaign.error) throw new Error(campaign.error);

    return {
      products: products.data,
      campaign: campaign.data,
      settings: widgetSettings.data,
    };
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Gamification Campaign Data",
    );
  }
};

export const action: ActionFunction = async ({
  request,
  params,
}: LoaderFunctionArgs) => {
  const { id } = params;
  const numericId = Number(id);

  const { admin, redirect, session } = await authenticate.admin(request);
  const formData = await request.formData();
  try {
    switch (formData.get("formAction")) {
      case "delete":
        if (!numericId || isNaN(numericId)) {
          throw new HttpError("Missing or Invalid Campaign ID", 400);
        }
        const [deleteResponse] = await resolveAll([
          deleteGamificationCampaign(admin, numericId, session.shop),
        ]);
        if (deleteResponse?.error) throw new Error(deleteResponse.error);
        return redirect("app/gamification-campaigns");

      case "save":
        let campaign: Record<string, any> = {};
        for (const [key, value] of formData.entries()) {
          if (key === "prizes") {
            campaign[key] = JSON.parse(value as string);
          } else if (
            ["id", "status", "gameType", "creditPerAmount"].includes(key)
          ) {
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

        const {
          startDate,
          endDate,
          startTime,
          endTime,
          setEndDate,
          createdAt,
          timeZone,
          formAction,
          ...rest
        } = campaign;

        const getCustomFile = (
          index: number,
        ): Omit<CustomFile, "id"> & { id: string | null } =>
          ({
            id:
              formData.get(`imageFileId[${index}]`) === "null"
                ? null
                : formData.get(`imageFileId[${index}]`),
            url: formData.get(`imageFileUrl[${index}]`) as
              | File
              | string
              | null,
          }) as any;

        const [updateResponse] = await resolveAll([
          updateGamificationCampaign(admin, session.shop, timeZone, {
            ...rest,
            start: toDateTime(campaign.startDate, campaign.startTime),
            end: campaign.setEndDate
              ? toDateTime(campaign.endDate, campaign.endTime)
              : null,
            prizes: campaign.prizes.map(
              (
                { winningProbability, campaignID, ...prize }: any,
                index: number,
              ) => ({
                ...prize,
                message:
                  prize.message === "" ? undefined : (prize.message as string),
                discountCode:
                  prize.type === 1
                    ? (prize as ICouponPrize).discountCode
                    : null,
                winningProbabilityMode: winningProbability.mode,
                winningProbabilityValue: winningProbability.value,
                imageFile: getCustomFile(index)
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
        return { success: true, message: updateResponse?.message };
    }
  } catch (error) {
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
  }>();

  const { campaign } = useLoaderData<{
    campaign: IGamificationCampaign;
  }>();
  const { ianaTimezone } = useRouteLoaderData("routes/app") as IRootData;

  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());

  const [editedData, setEditedData] =
    useState<GamificationCampaignFormState | null>(
      campaign
        ? ({
            ...(campaign as IGamificationCampaign),
            startDate:
              campaign && campaign.start
                ? parseDateTime(new Date(campaign.start)).dateStr
                : now.dateStr,
            startTime:
              campaign && campaign.start
                ? parseDateTime(new Date(campaign.start)).timeStr
                : now.timeStr,
            endDate:
              campaign && campaign.end
                ? parseDateTime(new Date(campaign.end)).dateStr
                : now.dateStr,
            endTime:
              campaign && campaign.end
                ? parseDateTime(new Date(campaign.end)).timeStr
                : now.timeStr,
            setEndDate: Boolean(campaign.end),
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

  // For handling navigation in case of DIRTY
  // const [pendingBlocker, setPendingBlocker] = useState<ReturnType<
  //   typeof useBlocker
  // > | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(editedData) !== JSON.stringify(state.initialData),
    [editedData, state.initialData],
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
    const validation = GamificationCampaignSchema.safeParse(editedData);
    if (!validation.success) {
      handleChange(validation, "validation");
      let errorPayload = parseError(validation);
      const { error } = errorPayload;
      shopify.toast.show(`Couldn’t save. ${error}`, {
        duration: 5000,
        isError: true,
      });
      return;
    }

    const formData = new FormData();
    formData.append("formAction", "save");
    for (const [key, value] of Object.entries(
      editedData as GamificationCampaignFormState,
    )) {
      if (value instanceof File) {
        formData.append(key, (value as any).url as string);
      } else if (Array.isArray(value) && typeof value[0] === "object") {
        formData.append(key, JSON.stringify(value));
      } else {
        formData.append(key, value);
      }
    }
    formData.append("timeZone", ianaTimezone);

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
    if (isDirty) {
      const openBtn = document.getElementById("open-unsaved-modal") as any;
      openBtn?.click();
    } else {
      navigate("/app/gamification-campaigns");
    }
  };

  useEffect(() => {
    if (actionData?.success) {
      shopify.toast.show(actionData.message, {
        duration: 5000,
      });
      setState((prev) => ({
        ...prev,
        initialData: editedData,
      }));
    } else if (actionData?.error) {
      shopify.toast.show(`Couldn’t save. ${actionData?.error}`, {
        duration: 5000,
        isError: true,
      });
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
  }, [actionData]);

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
        content: "Delete",
        tone: ToneValue.Critical as "critical",
        accessibilityLabel: "Delete action label",
        commandFor: "delete-modal",
        loading: isDeleting,
        disabled: isSaving,
      },
    ],
  };

  if (!editedData) return null;

  return (
    <PageLayout
      title="Gamification Post Purchase Campaign"
      showFooterPrimaryAction
      primaryAction={actions.primary}
      secondaryAction={actions.secondary}
    >
      <GamificationCampaignForm
        data={editedData ?? []}
        setData={
          setEditedData as React.Dispatch<
            React.SetStateAction<GamificationCampaignFormState>
          >
        }
        isSubmitting={isSubmitting}
        bannerState={state.bannerState}
        setBannerState={(value) => handleChange(value, "bannerState")}
        validation={state.validation}
        onBack={handleDiscard}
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
