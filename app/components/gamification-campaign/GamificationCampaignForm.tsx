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
  DateScheduler,
  GamePreview,
  PrizeList,
  SectionLayout,
  ErrorBanner,
  CustomInlineError,
} from "app/components";
import { Form, useLocation, useRouteLoaderData } from "react-router";
import { useEffect, useState } from "react";
import { GamificationCampaignFormProps } from "./types";
import { IWidgetSettings } from "../games/types";

const GamificationCampaignForm = ({
  data,
  setData,
  isSubmitting,
  bannerState,
  setBannerState,
  validation,
}: GamificationCampaignFormProps) => {
  const location = useLocation();
  const routeId = location.pathname.includes(
    "/app/create-gamification-campaign",
  )
    ? "routes/app.create-gamification-campaign"
    : "routes/app.gamification-campaign.$id";

  const { settings } = useRouteLoaderData(routeId) as {
    settings: IWidgetSettings;
  };

  const [errorPayload, setErrorPayload] = useState<ErrorPayload | null>(null);

  enum ColumnKey {
    Name = "name",
    GameType = "gameType",
    CreditPerAmount = "creditPerAmount",
    Prizes = "prizes",
    DateScheduler = "dateScheduler",
    Status = "status",
    GamePreview = "gamePreview",
  }

  useEffect(() => {
    if (validation && !validation.success) {
      let errorPayload = parseError(validation);
      console.log({ errorPayload })
      const { key, error, index } = errorPayload;
      if (key === "startDate" || key === "endDate") {
        errorPayload = {
          index: index,
          error: error,
          field: key,
          key: "dateScheduler",
        };
      }
      setErrorPayload(errorPayload);
      setTimeout(() => setErrorPayload(null), 5000);
    }
  }, [validation]);

  const sectionOneMarkup = () => (
    <s-stack rowGap="large-300">
      <SectionLayout title={data.name} onBack="/app/gamification-campaigns">
        <CustomTextfield
          label="Name"
          currentValue={data.name}
          onInput={(value) =>
            setData((prev) => updateState(prev, ColumnKey.Name, value))
          }
          error={
            errorPayload && errorPayload.key === ColumnKey.Name
              ? errorPayload.error
              : undefined
          }
        />
      </SectionLayout>
      <SectionLayout title="Game Selection">
        <CustomSelect
          width="250px"
          label="Game Options"
          detail={
            GAME_VALUES[GAME_LABELS[data.gameType as number] as GameType]
              ?.description
          }
          options={Object.values(GameType).map((type) => ({
            value: type,
            label: capitalize(type),
          }))}
          error={
            errorPayload && errorPayload.key === ColumnKey.GameType
              ? errorPayload.error
              : undefined
          }
          currentValue={GAME_LABELS[data.gameType]}
          onChange={(value) =>
            setData((prev) =>
              updateState(
                prev,
                ColumnKey.GameType,
                GAME_VALUES[value as GameType].value,
              ),
            )
          }
        />
      </SectionLayout>
      <SectionLayout title="Game Credit System">
        <CustomTextfield
          type="number"
          size="small"
          label="Every $XX Spend = 1 Game Credit"
          min={0}
          currentValue={(data.creditPerAmount as number)?.toString()}
          prefix="$"
          onInput={(value) =>
            setData((prev) =>
              updateState(prev, ColumnKey.CreditPerAmount, value),
            )
          }
          error={
            errorPayload && errorPayload.key === ColumnKey.CreditPerAmount
              ? errorPayload.error
              : undefined
          }
        />
      </SectionLayout>
      <s-stack rowGap="small">
        <PrizeList
          isSubmitting={isSubmitting}
          prizes={data.prizes}
          setPrizes={(updater) =>
            setData((prev) => ({
              ...prev,
              prizes:
                typeof updater === "function" ? updater(prev.prizes) : updater,
            }))
          }
          inlineError={Boolean(
            errorPayload &&
            errorPayload.field === ColumnKey.Prizes &&
            errorPayload.key === ColumnKey.Prizes &&
            errorPayload.index === -1,
          )}
          error={
            errorPayload &&
            errorPayload.index !== undefined &&
            errorPayload.field &&
            errorPayload.key === ColumnKey.Prizes
              ? {
                  ...errorPayload,
                  index: errorPayload.index as number,
                  field: errorPayload.field as string,
                }
              : undefined
          }
        />
        <CustomInlineError
          error={
            errorPayload &&
            errorPayload.field === ColumnKey.Prizes &&
            errorPayload.key === ColumnKey.Prizes &&
            errorPayload.index === -1
              ? errorPayload.error
              : undefined
          }
        />
      </s-stack>
      <SectionLayout title="Campaign Schedule Dates">
        <DateScheduler
          error={
            errorPayload &&
            errorPayload.field &&
            errorPayload.key === ColumnKey.DateScheduler
              ? { field: errorPayload.field, error: errorPayload.error }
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
      </SectionLayout>
    </s-stack>
  );

  const sectionTwoMarkup = () => (
    <s-stack rowGap="large-300">
      <SectionLayout>
        <CustomSelect
          label="Status"
          options={Object.values(StatusType)
            .filter(
              (status) =>
                status !== StatusType.Inactive &&
                status !== StatusType.Scheduled,
            )
            .map((status) => ({
              value: status,
              label: capitalize(status),
            }))}
          error={
            errorPayload && errorPayload.key === ColumnKey.Status
              ? errorPayload.error
              : undefined
          }
          currentValue={STATUS_LABELS[data.status]}
          onChange={(value) =>
            setData((prev) =>
              updateState(
                prev,
                ColumnKey.Status,
                STATUS_VALUES[value as StatusType],
              ),
            )
          }
        />
      </SectionLayout>
      <SectionLayout>
        <GamePreview
          playCount={data.playCount}
          selectedGame={data.gameType}
          prizes={data.prizes}
          settings={settings}
          creditPerAmount={data.creditPerAmount as number}
        />
      </SectionLayout>
    </s-stack>
  );

  return (
    <Form>
      <s-stack rowGap="small">
        <ErrorBanner
          content={bannerState.content as string}
          visible={bannerState.visible}
          onDismiss={setBannerState}
        />
        <s-grid gridTemplateColumns="2fr 1fr" gap="base">
          {sectionOneMarkup()}
          {sectionTwoMarkup()}
        </s-grid>
      </s-stack>
    </Form>
  );
};

export default GamificationCampaignForm;
