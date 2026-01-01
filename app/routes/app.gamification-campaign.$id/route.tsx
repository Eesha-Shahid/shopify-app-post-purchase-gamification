import { useCallback, useEffect, useState } from "react";
import { HttpError } from "app/utils/error";
import { ActionFunction, LoaderFunction, LoaderFunctionArgs, useActionData, useLoaderData, useNavigation, useSubmit } from "react-router";
import { deleteGamificationCampaign, getGamificationCampaignById, getProductsList, updateGamificationCampaign } from "app/api";
import { capitalize, parseDateTime, prepareFailedResponse, resolveAll, ResponsePayload, toDateTime } from "app/utils";
import { GamificationCampaignForm, PageLayout } from "app/components";
import { GamificationCampaignFormState, GamificationCampaignState } from "app/components/gamification-campaign/types";
import { ButtonVariant, ToneValue } from "app/constants/enums";
import { CustomFile, ICouponPrize, IGamificationCampaign, IPrize } from "app/definitions/types";
import { GamificationCampaignSchema } from "app/definitions/validators";
import { authenticate } from "app/shopify.server";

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

    const { session } = await authenticate.admin(request);

    const [products, campaign] = await resolveAll([
      getProductsList(request),
      getGamificationCampaignById(numericId, session.shop),
    ]);

    if (products.error) throw new Error(products.error);
    if (campaign.error) throw new Error(campaign.error);

    return { products: products.data, campaign: campaign.data }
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
    let response: ResponsePayload<IGamificationCampaign> | null = null;
    switch (formData.get("formAction")) {
      case "delete":
        if (!numericId || isNaN(numericId)) {
          throw new HttpError("Missing or Invalid Campaign ID", 400);
        }
        const [deleteResponse] = await resolveAll([
          deleteGamificationCampaign(admin, numericId, session.shop),
        ]);
        response = deleteResponse;
        break;

      case "update":
        let campaign: Record<string, any> = {};
        for (const [key, value] of formData.entries()) {
          if (key === "prizes") {
            campaign[key] = JSON.parse(value as string);
          } else if (["id", "status", "gameType", "creditPerAmount"].includes(key)) {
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
          formAction,
          ...rest
        } = campaign;

        const [updateResponse] = await resolveAll([
          updateGamificationCampaign(admin, session.shop, {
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
                imageFile: {
                  id: null,
                  url: formData.get(`imageFiles[${index}]`) as File,
                },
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
        response = updateResponse;
    }

    if (response?.error) throw new Error(response.error);

    return redirect("/app/gamification-campaigns");
  } catch (error) {
    return prepareFailedResponse(
      error,
      `Failed to ${capitalize(formData.get("formAction") as string)} Gamification Campaign`,
    );
  }
};

export default function GamificationCampaign() {
  const navigation = useNavigation();
  const submit = useSubmit();
  const isSubmitting = navigation.state === "submitting";
  const actionData = useActionData();

  const { campaign } =
    useLoaderData<{ campaign: IGamificationCampaign }>();

  const [state, setState] = useState<GamificationCampaignState>({
    validation: null,
    modalVisibility: false,
    bannerState: {
      content: null,
      visible: false,
    },
  });

  const [editedData, setEditedData] =
    useState<GamificationCampaignFormState | null>(
      campaign
        ? ({
            ...(campaign as IGamificationCampaign),
            startDate:
              campaign && campaign.start
                ? parseDateTime(new Date(campaign.start)).dateStr
                : parseDateTime(new Date()).dateStr,
            startTime:
              campaign && campaign.start
                ? parseDateTime(new Date(campaign.start)).timeStr
                : parseDateTime(new Date()).timeStr,
            endDate:
              campaign && campaign.end
                ? parseDateTime(new Date(campaign.end)).dateStr
                : parseDateTime(new Date()).dateStr,
            endTime:
              campaign && campaign.end
                ? parseDateTime(new Date(campaign.end)).timeStr
                : parseDateTime(new Date()).timeStr,
            setEndDate: campaign.end ?? false,
          } as GamificationCampaignFormState)
        : null,
    );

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
      return;
    }

    const formData = new FormData();
    formData.append("formAction", "update");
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

    editedData?.prizes.forEach((prize, index) => {
      const fileUrl = prize.imageFile
        ? (prize.imageFile as CustomFile).url
        : null;
      if (fileUrl) {
        formData.append(`imageFiles[${index}]`, fileUrl as Blob);
      }
    });
    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  const handleDelete = () => {
    const formData = new FormData();
    formData.append("formAction", "delete");
    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  useEffect(() => {
    if (actionData?.error) {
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
            content: actionData.error as string,
            visible: true,
          },
          "bannerState",
        );
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [actionData]);

  const actions = {
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: () => handleSubmit(),
      loading: isSubmitting,
    },
    secondary: {
      content: "Delete",
      tone: ToneValue.Critical as 'critical',
      accessibilityLabel: "Delete action label",
      commandFor: 'delete-modal',
      loading: isSubmitting,
    },
  };

  if (!editedData) return null;

  return (
    <PageLayout
      title="Gamification Post Purchase Campaign"
      primaryAction={actions.primary}
      secondaryAction={actions.secondary}
    >
     <GamificationCampaignForm
        data={editedData ?? []}
        setData={setEditedData as React.Dispatch<
          React.SetStateAction<GamificationCampaignFormState>
        >}
        isSubmitting={isSubmitting}
        bannerState={state.bannerState}
        setBannerState={(value) => handleChange(value, "bannerState")}
        validation={state.validation}
      /> 
      <s-modal
        id="delete-modal"
        heading={`Delete Campaign`}
      >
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
    </PageLayout>
  );
}
