import { useCallback, useEffect, useState } from "react";
import { HttpError } from "app/utils/error";
import {
  ActionFunction,
  LoaderFunction,
  LoaderFunctionArgs,
  redirect,
  unstable_createMemoryUploadHandler,
  unstable_parseMultipartFormData,
} from "@remix-run/node";

import {
  useNavigate,
  useNavigation,
  useSubmit,
  useActionData,
  useLoaderData,
} from "@remix-run/react";

import {
  prepareSuccessResponse,
  prepareFailedResponse,
  ResponsePayload,
  parseDateTime,
  resolveAll,
  toDateTime,
  capitalize,
} from "app/utils";

import {
  GamificationCampaignFormState,
  GamificationCampaignState,
} from "app/components/gamification-campaign/types";

import {
  deleteGamificationCampaign,
  getGamificationCampaignById,
  getProductList,
  updateGamificationCampaign,
} from "app/api";

import {
  CustomFile,
  ICouponPrize,
  IGamificationCampaign,
  IPrize,
} from "app/definitions/types";

import { Page, Divider } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { ToneValue } from "app/constants/enums";
import { CustomModal, GamificationCampaignForm } from "app/components";
import { GamificationCampaignSchema } from "app/definitions/validators";
import { authenticate } from "app/api/shopify.server";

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
      getProductList(request),
      getGamificationCampaignById(numericId, session.shop),
    ]);

    if (products.error) throw new Error(products.error);
    if (campaign.error) throw new Error(campaign.error);

    return prepareSuccessResponse(
      { products: products.data, campaign: campaign.data },
      "Gamification Campaign Data Fetched Successfully",
    );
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

  const uploadHandler = unstable_createMemoryUploadHandler({
    maxPartSize: 20 * 1024 * 1024,
  });
  const formData = await unstable_parseMultipartFormData(
    request,
    uploadHandler,
  );

  try {
    const { session } = await authenticate.admin(request);
    let response: ResponsePayload<IGamificationCampaign> | null = null;
    switch (formData.get("formAction")) {
      case "delete":
        if (!numericId || isNaN(numericId)) {
          throw new HttpError("Missing or Invalid Campaign ID", 400);
        }
        const [deleteResponse] = await resolveAll([
          deleteGamificationCampaign(request, numericId, session.shop),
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

        const [createResponse] = await resolveAll([
          updateGamificationCampaign(request, session.shop, {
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
        response = createResponse;
    }

    if (response?.error) {
      throw new Error(response.error);
    }

    return redirect("/app/gamification-campaigns");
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
  const actionData = useActionData<ResponsePayload<undefined>>();

  const { data } =
    useLoaderData<ResponsePayload<{ campaign: IGamificationCampaign }>>();
  const { campaign } = data;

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
    back: {
      content: "Back to Gamification Campaigns",
      url: "/app/gamification-campaigns",
    },
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onAction: handleSubmit,
      loading: isSubmitting,
    },
    secondary: {
      header: [
        {
          content: "Discard",
          accessibilityLabel: "Discard action label",
          onAction: () => navigate("/app/gamification-campaigns"),
          loading: isSubmitting,
        },
      ],
      footer: [
        {
          content: "Delete Gamification Campaign",
          destructive: true,
          accessibilityLabel: "Delete action label",
          onAction: () => handleChange(true, "modalVisibility"),
          loading: isSubmitting,
        },
      ],
    },
  };

  if (!editedData) return null;

  return (
    <Page
      fullWidth
      title="Edit Gamification Campaign"
      backAction={actions.back}
      primaryAction={actions.primary}
      secondaryActions={actions.secondary.header}
    >
      <Divider />
      <CustomModal
        content={{
          title: "Delete Gamification Campaign",
          subtitle:
            "Are you sure you want to delete this campaign? This action cannot be undone.",
        }}
        modal={{
          open: state.modalVisibility,
          setModal: (value) => handleChange(value, "modalVisibility"),
        }}
        actions={{
          primary: {
            tone: ToneValue.Critical,
            content: "Delete",
            onAction: handleDelete,
          },
        }}
      />
      <TitleBar title={editedData?.name} />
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
        actions={{
          primary: actions.primary,
          secondary: actions.secondary.footer,
        }}
        validation={state.validation}
      />
    </Page>
  );
}
