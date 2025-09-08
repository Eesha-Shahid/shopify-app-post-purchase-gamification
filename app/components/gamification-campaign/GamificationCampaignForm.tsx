import {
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
import { GameType, StatusType } from "app/constants/enums";
import { capitalize, ErrorPayload, parseError, updateState } from "app/utils";
import {
  CustomTextfield,
  CustomSelect,
  FormSection,
  DateScheduler,
  GamePreview,
  PrizeList,
  Typography,
  CustomInlineError,
  ErrorBanner,
} from "app/components";
import { Form as RemixForm, } from "@remix-run/react";
import { useEffect, useState } from "react";
import { GamificationCampaignFormProps } from "./types";

const GamificationCampaignForm = ({
  data,
  setData,
  isSubmitting,
  bannerState,
  setBannerState,
  actions,
  validation
}: GamificationCampaignFormProps) => {  
  const [errorPayload, setErrorPayload] = useState<ErrorPayload | null>(null)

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
      key: "creditPerAmount",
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

  useEffect(() => {
    if (validation && !validation.success) {
      let errorPayload = parseError(validation)
      const { key, error, index } = errorPayload;
      if (key === 'startDate' || key === 'endDate') {
        errorPayload = {
          index: index,
          error: error,
          field: key,
          key: 'dateScheduler',
        };
      }
      setErrorPayload(errorPayload)
      setTimeout(() => setErrorPayload(null), 3000);
    }
  }, [validation])

  const renderField = (field: (typeof fields)[number]) => {
    let content: React.ReactNode = null;

    switch (field.type) {
      case "text":
      case "number":
        content = (
          <CustomTextfield
            error={errorPayload && errorPayload.key === field.key 
              ? errorPayload.error 
              : undefined
            }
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
            error={errorPayload && errorPayload.key === field.key 
              ? errorPayload.error 
              : undefined
            }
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
            gameType={data.gameType}
            playCount={data.playCount}
            prizes={data.prizes}
            setPrizes={(updater) =>
              setData((prev) => ({
                ...prev,
                prizes: typeof updater === "function" ? updater(prev.prizes) : updater,
              }))
            }
            isSubmitting={isSubmitting}
            error={errorPayload && errorPayload.index !== undefined && errorPayload.field && errorPayload.key === field.key 
              ? { 
                  ...errorPayload, 
                  index: errorPayload.index as number,  
                  field: errorPayload.field as string
                }
              : undefined
            }
          />
        );
        break;

      case "dateScheduler":
        content = (
          <DateScheduler
            error={errorPayload && errorPayload.field && errorPayload.key === field.key 
              ? { field: errorPayload.field, error: errorPayload.error} 
              : undefined
            }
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
        content = 
          <GamePreview 
            playCount={data.playCount}
            selectedGame={data.gameType} 
            prizes={data.prizes} 
          />;
        break;

      default:
        return null;
    }

    return (
      <>
       {field.type === 'prizelist'  
        ? <BlockStack gap={'400'}>
            <FormSection
              key={String(field.key)}
              title={"title" in field ? field.title : undefined}
              padding={field.type === "prizelist" ? "400" : undefined}
            >
              {content}
            </FormSection>
            <CustomInlineError error={
              errorPayload?.error 
                && errorPayload.key === 'prizes'
                && errorPayload.field === 'prizes' 
                  ? errorPayload.error 
                  : undefined
              }
            />
            <Typography type='subtitle' text='*Percentage value must add up to exactly 100%.' />
          </BlockStack>
        : <FormSection
            key={String(field.key)}
            title={"title" in field ? field.title : undefined}
          >
            {content}
          </FormSection>
        }
      </>
    );
  };

  const renderSection = (sectionNumber: number) => {
    return (
      <BlockStack gap="1000">
        {fields
          .filter((field) => field.section === sectionNumber)
          .map((field, index) => (
            <div key={index}>
              {renderField(field)}
            </div>
          ))}
      </BlockStack>
    );
  };

  return (
    <RemixForm method="post">
      <FormLayout>
        <ErrorBanner 
          content={bannerState.content as string} 
          visible={bannerState.visible} 
          onDismiss={setBannerState}
        />
        <Layout>
          <Layout.Section>{renderSection(1)}</Layout.Section>
          <Layout.Section variant="oneThird">{renderSection(2)}</Layout.Section>
        </Layout>
        <PageActions 
          primaryAction={actions.primary} 
          {...(actions.secondary ? { secondaryActions: actions.secondary } : {})}
        />
      </FormLayout>
    </RemixForm>
  );
};

export default GamificationCampaignForm;
