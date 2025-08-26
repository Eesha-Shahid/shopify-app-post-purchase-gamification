import { useEffect, useState } from "react";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  ResponsePayload,
} from "app/utils";

import {
  Divider,
  Page,
} from "@shopify/polaris";

import {
  useActionData,
  useNavigate,
  useNavigation,
  useSubmit,
} from "@remix-run/react";

import {
  ActionFunction,
  LoaderFunction,
  LoaderFunctionArgs,
  unstable_createMemoryUploadHandler,
  unstable_parseMultipartFormData,
} from "@remix-run/node";

import { 
  IPrize, 
  IProduct
} from "app/models";
import { GamificationCampaignForm } from "app/components";
import { GamificationCampaignFormState } from "app/components/gamification-campaign/GamificationCampaignForm";

export const loader: LoaderFunction = async() => {
  try {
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
    ]
    return prepareSuccessResponse({ products }, 'Create Gamification Campaign Data Fetched Successfully')
  } catch (error) {
    return prepareFailedResponse(error, 'Failed to Fetch Create Gamification Campaign Data')
  }
}

export const action: ActionFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  try {
    const uploadHandler = unstable_createMemoryUploadHandler({
      maxPartSize: 20 * 1024 * 1024,
    });
    const formData = await unstable_parseMultipartFormData(
      request,
      uploadHandler,
    );
    const formState = Object.fromEntries(formData);
    return prepareSuccessResponse(
      null,
      "Gamification Campaign Created Successfully",
    );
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
  const actionData = useActionData<ResponsePayload<undefined>>();

  const props = {
    error: {
      field: "",
      error: "",
      index: 0,
    },
  };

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

  const [formState, setFormState] = useState<GamificationCampaignFormState>({
    name: "",
    status: 1,
    gameType: 1,
    gameCredit: null,
    startDate: null,
    startTime: null,
    endDate: null,
    endTime: null,
    setEndDate: false,
    prizes: [
      {
        id: 1,
        name: "",
        type: 1,
        discountCode: "",
        message: "",
        winningProbability: {
          mode: 1,
          value: null,
        },
        imageFile: {
          id: null, 
          url: null
        },
      },
      {
        id: 2,
        name: "Prize 2",
        type: 1,
        discountCode: "",
        message: "",
        winningProbability: {
          mode: 1,
          value: null,
        },
        imageFile: {
          id: null, 
          url: null
        },
      },
      {
        id: 3,
        name: "Prize 3",
        type: 1,
        discountCode: "",
        message: "",
        winningProbability: {
          mode: 2,
          value: null,
        },
        imageFile: {
          id: null, 
          url: null
        },
      },
    ] as IPrize[],
  });

  const handleSubmit = () => {};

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
      },
    };

  return (
    <Page
      fullWidth
      title="Create New Gamification Campaign"
      backAction={actions.back}
      primaryAction={actions.primary}
      secondaryActions={actions.secondary.header}
    >
      <Divider />
      <GamificationCampaignForm
        data={formState}
        setData={setFormState}
        isSubmitting={isSubmitting}
        bannerState={bannerState}
        setBannerState={setBannerState}
        primaryAction={actions.primary}
      />
    </Page>
  );
}
