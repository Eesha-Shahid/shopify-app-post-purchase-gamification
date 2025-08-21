import { LoaderFunction, LoaderFunctionArgs } from "@remix-run/node";
import {
  useNavigate,
  useNavigation,
  useSubmit,
  useActionData,
  useLoaderData,
} from "@remix-run/react";
import { TitleBar } from "@shopify/app-bridge-react";
import { Page, Divider } from "@shopify/polaris";
import { CustomModal, GamificationCampaignForm } from "app/components";
import { GamificationCampaignFormState } from "app/components/gamification-campaign/GamificationCampaignForm";
import { ToneValue } from "app/constants/enums";
import { IGamificationCampaign, IProduct } from "app/models";
import {
  prepareSuccessResponse,
  prepareFailedResponse,
  ResponsePayload,
  parseDateTime,
} from "app/utils";
import { HttpError } from "app/utils/error";
import { useEffect, useState } from "react";

export const loader: LoaderFunction = async ({ params }: LoaderFunctionArgs) => {
  try {
    const { id } = params;
    const numericId = Number(id);

    if (!id || isNaN(numericId)) {
      throw new HttpError("Missing or invalid campaign ID", 400);
    }
    
    const products: IProduct[] = [
      {
        id: 1,
        title: "Product 1",
        url: null,
      },
      {
        id: 2,
        title: "Product 2",
        url: null,
      },
    ];

    const campaign: Omit<IGamificationCampaign, 
      'start' | 'end' | 'startDate' | 'startTime' | 'endDate' | 'endTime'> & {
      start: string; end: string
    } = {
      id: 1,
      name: 'Campaign 1',
      status: 1,
      start: "2025-08-21T12:55:00.000Z",
      end: "2025-08-21T14:35:00.000Z",
      gameType: 1,
      gameCredit: 100,
      prizes: [
        {
        id: 1,
        name: "Prize 1",
        type: 1,
        discountCode: "10",
        message: undefined,
        winningProbability: {
          mode: 2,
          value: 20,
        },
        imageFile: {
          id: null, 
          url: null
        },
      },
      ]
    }

    return prepareSuccessResponse(
      { products, campaign },
      "Gamification Campaign Data Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Gamification Campaign Data",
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

  const props = {
    error: {
      field: "",
      error: "",
      index: 0,
    },
  };

  const [editedData, setEditedData] =
    useState<GamificationCampaignFormState | null>(
      campaign
      ? {
          ...(campaign as IGamificationCampaign),
          startDate: campaign && campaign.start
            ? parseDateTime(new Date(campaign.start)).dateStr
            : parseDateTime(new Date()).dateStr,
          startTime: campaign && campaign.start
            ? parseDateTime(new Date(campaign.start)).timeStr
            : parseDateTime(new Date()).timeStr,
          endDate: campaign && campaign.end
            ? parseDateTime(new Date(campaign.end)).dateStr
            : parseDateTime(new Date()).dateStr,
          endTime: campaign && campaign.end
            ? parseDateTime(new Date(campaign.end)).timeStr
            : parseDateTime(new Date()).timeStr,
          setEndDate: campaign.end ?? false
        } as GamificationCampaignFormState
      : null
    );

  const [confirmationModal, setConfirmationModal] = useState<boolean>(false);

  const [bannerState, setBannerState] = useState<{
    content: string | null;
    visibile: boolean;
  }>({
    content: null,
    visibile: false,
  });

  const [errorState, setErrorState] = useState<{
    name: string | null;
  }>({
    name: null,
  });

  const handleSubmit = () => {
    const formData = new FormData();
    formData.append("formAction", "update");
    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  const handleDelete = () => {
    const formData = new FormData();
    formData.append("formAction", "delete");
    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  const handleErrorChange = (value: unknown, fieldName: string) => {
    setErrorState((prev) => ({ ...prev, [fieldName]: value }));
  };

  useEffect(() => {
    if (actionData?.error) {
      setBannerState({ content: actionData.error, visibile: true });

      const timeout = setTimeout(() => {
        setBannerState({ content: null, visibile: false });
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
          onAction: () => setConfirmationModal(true),
          loading: isSubmitting,
        },
      ],
    },
  };

  if (!editedData) return null;

  return (
    <Page
      fullWidth
      title="Create New Gamification Campaign"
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
          open: confirmationModal,
          setModal: setConfirmationModal,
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
        setData={setEditedData as React.Dispatch<React.SetStateAction<GamificationCampaignFormState>>}
        isSubmitting={isSubmitting}
        bannerState={bannerState}
        setBannerState={setBannerState}
        primaryAction={actions.primary}
      />
    </Page>
  );
}
