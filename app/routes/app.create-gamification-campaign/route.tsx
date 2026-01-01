import { useEffect, useState } from "react";
import {
  parseDateTime,
  prepareFailedResponse,
  resolveAll,
  toDateTime,
} from "app/utils";
import {
  ActionFunction,
  LoaderFunction,
  LoaderFunctionArgs,
  useActionData,
  useNavigation,
  useSubmit,
} from "react-router";
import {
  BannerState,
  GamificationCampaignFormState,
} from "app/components/gamification-campaign/types";
import { CustomFile, ICouponPrize, IGamificationCampaign, IPrize } from "app/definitions/types";
import { GamificationCampaignForm, PageLayout } from "app/components";
import { createGamificationCampaign, getProductsList } from "app/api";
import { GamificationCampaignSchema } from "app/definitions/validators";
import z, { ZodSafeParseResult } from "zod";
import { authenticate } from "app/shopify.server";

export const loader: LoaderFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  try {
    const [products] = await resolveAll([getProductsList(request)]);
    if (products.error) throw new Error(products.error);
    return { products: products.data };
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

    const { id, startDate, endDate, startTime, endTime, setEndDate, ...rest } = campaign
    
    const [ response ] = await resolveAll([ createGamificationCampaign(admin, session.shop, {
      ...rest,
      start: toDateTime(campaign.startDate, campaign.startTime),
      end: campaign.setEndDate
        ? toDateTime(campaign.endDate, campaign.endTime)
        : null,
      prizes: campaign.prizes.map(({ id, winningProbability, ...prize }: any, index: number) => ({
          ...prize,
          message: prize.message === "" ? undefined : prize.message as string,
          discountCode: prize.type === 1 ? (prize as ICouponPrize).discountCode : null,
          winningProbabilityMode: winningProbability.mode,
          winningProbabilityValue: winningProbability.value,
          imageFile: {
            id: null,
            url: formData.get(`imageFiles[${index}]`) as File
          }
        })
      )} as unknown as Omit<IGamificationCampaign, 'id' | 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'prizes'> & {
          prizes: (Omit<IPrize, 'winningProbability'> & { 
            winningProbabilityMode: number; winningProbabilityValue: number})[]
    })])

    if (response.error) {
      throw new Error(response.error)
    }

    return redirect('/app/gamification-campaigns')
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Create Gamification Campaign",
    );
  }
};

export default function CreateGammifcationCampaign() {
  const navigation = useNavigation();
  const submit = useSubmit();
  const isSubmitting = navigation.state === "submitting";
  const actionData = useActionData();
  const [validation, setValidation] = useState<ZodSafeParseResult<
    z.infer<typeof GamificationCampaignSchema>
  > | null>(null);

  const [bannerState, setBannerState] = useState<BannerState>({
    content: null,
    visible: false,
  });

  const [formState, setFormState] = useState<GamificationCampaignFormState>({
    name: "",
    status: 1,
    gameType: 1,
    creditPerAmount: null,
    startDate: parseDateTime(new Date()).dateStr,
    startTime: parseDateTime(new Date()).timeStr,
    endDate: parseDateTime(new Date()).dateStr,
    endTime: parseDateTime(new Date()).timeStr,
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

  const handleSubmit = () => {
    const validation = GamificationCampaignSchema.safeParse(formState);

    if (!validation.success) {
      setValidation(validation);
      return;
    }

    const formData = new FormData();
    for (const [key, value] of Object.entries(formState)) {
      if (value instanceof File) {
        formData.append(key, (value as any).url as string);
      } else if (Array.isArray(value) && typeof value[0] === "object") {
        formData.append(key, JSON.stringify(value));
      } else {
        formData.append(key, value);
      }
    }

    formState.prizes.forEach((prize, index) => {
      const fileUrl = (prize.imageFile as CustomFile).url;
      if (fileUrl) {
        formData.append(
          `imageFiles[${index}]`,
          fileUrl as Blob,
        );
      }
    });

    submit(formData, { method: "post", encType: "multipart/form-data" });
  };

  useEffect(() => {
    if (actionData?.error) {
      setBannerState({ content: actionData.error, visible: true });

      const timeout = setTimeout(() => {
        setBannerState({ content: null, visible: false });
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [actionData]);

  const actions = {
    back: {
      content: "Discard",
      accessibilityLabel: "Back to gamification campaigns",
      href: "/app/gamification-campaigns",
    },
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: () => handleSubmit(),
      loading: isSubmitting,
    },
    secondary: {
      content: "Discard",
      accessibilityLabel: "Discard action label",
      href: '/app/gamification-campaigns'
    },
  };

  return (
    <PageLayout
      title="Gamification Post Purchase Campaign"
      primaryAction={actions.primary}
      secondaryAction={actions.secondary}
    >
      <GamificationCampaignForm
        data={formState}
        setData={setFormState}
        isSubmitting={isSubmitting}
        bannerState={bannerState}
        setBannerState={setBannerState}
        validation={validation}
      />
    </PageLayout>
  );
}
