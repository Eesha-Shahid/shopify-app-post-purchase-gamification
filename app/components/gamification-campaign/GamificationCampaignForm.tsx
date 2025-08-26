import {
  Banner,
  BlockStack,
  FormLayout,
  Layout,
  PageActions,
} from "@shopify/polaris";
import {
  GAME_LABELS,
  STATUS_LABELS,
  GAME_VALUES,
  STATUS_VALUES,
} from "app/constants";
import { GameType, StatusType, ToneValue } from "app/constants/enums";
import { capitalize, updateState } from "app/utils";
import {
  CustomTextfield,
  CustomSelect,
  FormSection,
  DateScheduler,
  GamePreview,
  PrizeList,
} from "app/components";
import { IGamificationCampaign } from "app/models";
import { Form as RemixForm, } from "@remix-run/react";

export interface GamificationCampaignFormState
  extends Omit<IGamificationCampaign, "id" | "start" | "end"> {
  setEndDate: boolean;
}

interface GamificationCampaignFormProps {
  data: GamificationCampaignFormState;
  setData: React.Dispatch<React.SetStateAction<GamificationCampaignFormState>>;
  isSubmitting: boolean;
  bannerState: {
    content: string | null;
    visibile: boolean;
  };
  setBannerState: React.Dispatch<
    React.SetStateAction<{
      content: string | null;
      visibile: boolean;
    }>
  >;
  primaryAction: {
    content: string;
    accessibilityLabel: string;
    onAction: () => void;
    loading: boolean;
  }
}

const GamificationCampaignForm = ({
  data,
  setData,
  isSubmitting,
  bannerState,
  setBannerState,
  primaryAction
}: GamificationCampaignFormProps) => {  
  const fields = [
    {
      type: "text",
      label: "Name",
      key: "name",
      section: 1,
    },
    {
      title: "Game Selection",
      type: "select",
      label: "Game Options",
      key: "gameType",
      options: Object.values(GameType).map((type) => ({
        value: type,
        label: capitalize(type),
      })),
      section: 1,
    },
    {
      title: "Game Credit System",
      type: "number",
      label: "Every $XX Spend = 1 Game Credit",
      key: "gameCredit",
      prefix: "$",
      section: 1,
    },
    {
      key: "prizes",
      title: "Prizes And Probability",
      type: "prizelist",
      section: 1,
    },
    {
      key: "dateScheduler",
      title: "Campaign Schedule Dates",
      type: "dateScheduler",
      section: 1,
    },
    {
      type: "select",
      label: "Status",
      key: "status",
      options: Object.values(StatusType)
        .filter(
          (status) =>
            status !== StatusType.Inactive && status !== StatusType.Scheduled,
        )
        .map((status) => ({
          value: status,
          label: capitalize(status),
        })),
      section: 2,
    },
    {
      type: "gamePreview",
      key: "gamePreview",
      section: 2,
    },
  ] as const;

  const renderField = (field: (typeof fields)[number]) => {
    let content: React.ReactNode = null;

    switch (field.type) {
      case "text":
      case "number":
        content = (
          <CustomTextfield
            label={field.label}
            type={field.type}
            prefix={"prefix" in field ? field.prefix : undefined}
            currentValue={String(data[field.key] ?? "")}
            onChange={(value) =>
              setData((prev) =>
                updateState(
                  prev,
                  field.key,
                  field.type === "number"
                    ? value === ""
                      ? null
                      : Number(value)
                    : value,
                ),
              )
            }
          />
        );
        break;

      case "select":
        content = (
          <CustomSelect
            label={field.label}
            options={field.options}
            currentValue={
              field.key === "gameType"
                ? GAME_LABELS[data[field.key]]
                : STATUS_LABELS[data[field.key]]
            }
            subtitle={
              field.key === "gameType"
                ? GAME_VALUES[
                    GAME_LABELS[data[field.key] as number] as GameType
                  ]?.description
                : undefined
            }
            onChange={(value) =>
              setData((prev) =>
                updateState(
                  prev,
                  field.key,
                  field.key === "gameType"
                    ? GAME_VALUES[value as GameType].value
                    : STATUS_VALUES[value as StatusType],
                ),
              )
            }
          />
        );
        break;

      case "prizelist":
        content = (
          <PrizeList
            prizes={data.prizes}
            setPrizes={(updater) =>
              setData((prev) => ({
                ...prev,
                prizes: typeof updater === "function" ? updater(prev.prizes) : updater,
              }))
            }
            isSubmitting={isSubmitting}
          />
        );
        break;

      case "dateScheduler":
        content = (
          <DateScheduler
            start={{
              date: {
                value: data.startDate,
                onChange: (value) =>
                  setData((prev) => updateState(prev, "startDate", value)),
              },
              time: {
                value: data.startTime,
                onChange: (value) =>
                  setData((prev) => updateState(prev, "startTime", value)),
              },
            }}
            end={{
              date: {
                value: data.endDate,
                onChange: (value) =>
                  setData((prev) => updateState(prev, "endDate", value)),
              },
              time: {
                value: data.endTime,
                onChange: (value) =>
                  setData((prev) => updateState(prev, "endTime", value)),
              },
            }}
            setEndDate={data.setEndDate}
            onSetEndDate={(value: boolean) =>
              setData((prev) => updateState(prev, "setEndDate", value))
            }
          />
        );
        break;

      case "gamePreview":
        content = <GamePreview />;
        break;

      default:
        return null;
    }

    return (
      <FormSection
        key={String(field.key)}
        title={"title" in field ? field.title : undefined}
        padding={field.type === "prizelist" ? "400" : undefined}
      >
        {content}
      </FormSection>
    );
  };

  const renderSection = (sectionNumber: number) => {
    return (
      <BlockStack gap="1000">
        {fields
          .filter((field) => field.section === sectionNumber)
          .map((field) => renderField(field))}
      </BlockStack>
    );
  };

  return (
    <RemixForm method="post">
      <FormLayout>
        {bannerState.visibile && (
          <Banner
            title="Error"
            onDismiss={() => setBannerState({ content: null, visibile: false })}
            tone={ToneValue.Critical}
          >
            <p>{bannerState.content}</p>
          </Banner>
        )}
        <Layout>
          <Layout.Section>{renderSection(1)}</Layout.Section>
          <Layout.Section variant="oneThird">{renderSection(2)}</Layout.Section>
        </Layout>
        <PageActions primaryAction={primaryAction} />
      </FormLayout>
    </RemixForm>
  );
};

export default GamificationCampaignForm;
