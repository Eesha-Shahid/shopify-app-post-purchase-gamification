import { useCallback, useEffect, useMemo, useState } from "react";
import { IRootData } from "../app";
import { HttpError, parseError } from "app/utils/error";
import { authenticate } from "app/shopify.server";
import { ButtonVariant, PageSize, PlanType, ToneValue } from "app/constants/enums";
import { CampaignErrorState, GamificationCampaignForm, PageLayout, Typography } from "app/components";

import {
  getShopDetails,
  getProductsList,
  getWidgetSettings,
  deleteGamificationCampaign,
  updateGamificationCampaign,
  getGamificationCampaignById,
} from "app/api";

import { capitalize, resolveAll, prepareFailedResponse } from "app/utils";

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
  IGamificationCampaign,
} from "app/definitions/types";
import { boundary } from "@shopify/shopify-app-react-router/server";

export const loader: LoaderFunction = async ({
  params,
  request,
}: LoaderFunctionArgs) => {
  try {
    const { admin, billing, session } = await authenticate.admin(request);

    const { id } = params;
    const numericId = Number(id);

    if (!id || isNaN(numericId)) {
      throw new HttpError("Missing or Invalid Campaign ID", 400);
    }

    const { hasActivePayment } = await billing.check({
      plans: [PlanType.UsagePlan],
      isTest: true,
    });

    if (!hasActivePayment) {
      const shop = session.shop.replace(".myshopify.com", "");
      return await billing.request({
        plan: PlanType.UsagePlan,
        isTest: true,
        returnUrl: `https://admin.shopify.com/store/${shop}/apps/post-purchase-gamification/app/gamification-campaign/${id}`,
      });
    }

    const [shop] = await resolveAll([getShopDetails(admin)]);
    if (shop.error) throw new Error(shop.error);

    const ianaTimezone = shop.data?.ianaTimezone ?? "UTC";

    const [products, widgetSettings, campaign] = await resolveAll([
      getProductsList(admin),
      getWidgetSettings(session.shop),
      getGamificationCampaignById(session.shop, numericId),
    ]);

    if (products.error) throw new Error(products.error);
    if (widgetSettings.error) throw new Error(widgetSettings.error);
    if (campaign.error) throw new Error(campaign.error);

    const campaignData = campaign.data;
    if (!campaignData) throw new Error("Campaign not found");
    const startZoned = fromUTCToZoned(
      campaignData.start as unknown as string, 
      ianaTimezone
    );
    const endZoned = fromUTCToZoned(
      campaignData.end as unknown as string,
      ianaTimezone,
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
    };
  } catch (error) {
    const failed = prepareFailedResponse(
      error,
      "Failed to Fetch Gamification Campaign Data",
    );
    return { ...failed, campaign: null, products: [], settings: null };
  }
};

export const action: ActionFunction = async ({
  request,
  params,
}: LoaderFunctionArgs) => {
  const { id } = params;
  const numericId = Number(id);

  const { admin, billing, session, redirect } = await authenticate.admin(request);

  const formData = await request.formData();
  const formAction = formData.get("formAction");

  if (formAction === "billing") {
    const shop = session.shop.replace(".myshopify.com", "");
    return await billing.request({
      plan: PlanType.UsagePlan,
      isTest: true,
      returnUrl: `https://admin.shopify.com/store/${shop}/apps/post-purchase-gamification/app/gamification-campaign/${id}`,
    });
  }

  const campaign: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key === "prizes") {
      campaign[key] = JSON.parse(value as string);
    } else if (["id", "status", "gameType", "creditPerAmount"].includes(key)) {
      campaign[key] = Number(value);
    } else if (key === "setEndDate") {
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
    ...rest
  } = campaign;

  try {
    switch (formAction) {
      case "delete": {
        if (!numericId || isNaN(numericId)) {
          throw new HttpError("Missing or Invalid Campaign ID", 400);
        }
        const [deleteResponse] = await resolveAll([
          deleteGamificationCampaign(session.shop, numericId),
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
                { winningProbability, campaignID, ...prize }: IPrize & { campaignID: number },
                index: number,
              ) => ({
                ...prize,
                message:
                  prize.message === "" ? null : (prize.message as string),
                discountCode:
                  prize.type === 1
                    ? (prize as ICouponPrize).discountCode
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
    error?: string;
  }>();
  const { campaign, error: loadError } = loaderData ?? {};

  const fetcher = useFetcher();
  const isLoading = fetcher.state === "submitting";
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  const rootData = useRouteLoaderData("routes/app") as IRootData | undefined;
  const hasUsageSubscription = rootData?.hasUsageSubscription ?? false;
  const ianaTimezone = rootData?.ianaTimezone ?? "UTC";

  const now = getShopLocalDateTimeStrings(ianaTimezone, new Date());

  const [editedData, setEditedData] =
    useState<GamificationCampaignFormState | null>(
      campaign
        ? ({
            ...(campaign as IGamificationCampaign),
            endDate:
              campaign && campaign.endDate ? campaign.endDate : now.dateStr,
            endTime: campaign && campaign.end ? campaign.endTime : now.timeStr,
            setEndDate: Boolean(campaign.endDate && campaign.endTime),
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
    () => JSON.stringify(editedData) !== JSON.stringify(state.initialData),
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
          <s-stack direction="block" alignItems="center" alignContent="center" justifyContent="center" gap="small" blockSize="100%">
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
                This page is inaccessible because your account does not have an active subscription.
              </s-text>
              {!isClient ? (
                <s-button variant={ButtonVariant.Primary} disabled>Loading…</s-button>
              ) : (
                <fetcher.Form method="post"> 
                  <input type="hidden" name="formAction" value="billing" />
                  <s-button variant={ButtonVariant.Primary} type="submit" disabled={isLoading}>
                    {isLoading ? "Redirecting to billing..." : "Purchase a subscription"}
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
        heading={!campaign && !loadError ? "Campaign not found" : "Couldn't load this campaign"}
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
  console.error("GamificationCampaign route error:", error);

  const isNotFound =
    isRouteErrorResponse(error) && (error.status === 404 || error.status === 400);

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
