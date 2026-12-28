import { useEffect, useState } from "react";
import { Form, useLocation, useRouteLoaderData } from "react-router";
import { GameType, StatusType } from "app/constants/enums";
import { capitalize, updateState } from "app/utils";
import { ErrorPayload, parseError } from "app/utils/error";
import { GamificationCampaignFormProps } from "./types";
import { IWidgetSettings } from "../games/types";

import {
  GAME_LABELS,
  STATUS_LABELS,
  GAME_VALUES,
  STATUS_VALUES,
} from "app/constants";
import {
  CustomTextfield,
  CustomSelect,
  DateScheduler,
  GamePreview,
  PrizeList,
  SectionLayout,
  ErrorBanner,
  CustomInlineError,
  GameVisualsCustomization,
} from "app/components";
import CreditScopeSelector from "./CreditScopeSelector";

const GamificationCampaignForm = ({
  data,
  setData,
  availableFonts,
  bannerState,
  setBannerState,
  validation,
  onBack,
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
    MaxCredit = "maxCredit",
    Prizes = "prizes",
    DateScheduler = "dateScheduler",
    Status = "status",
    GamePreview = "gamePreview",
  }

  const scrollToError = (field?: string) => {
    if (!field) return;

    const el = document.getElementById(field);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      (el as HTMLElement).focus?.();
    }
  };

  useEffect(() => {
    if (validation && !validation.success) {
      let errorPayload = parseError(validation);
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
      setTimeout(() => {
        // Prizes
        if (errorPayload.key === ColumnKey.Prizes) {
          if (errorPayload.index !== undefined) {
            scrollToError(
              errorPayload.subField
                ? `coupon-${errorPayload.subField}`
                : `${ColumnKey.Prizes}-${errorPayload.field}-${errorPayload.index}`,
            );
          } else {
            scrollToError(ColumnKey.Prizes);
          }
        }
        // Date Scheduler
        else if (errorPayload.key === ColumnKey.DateScheduler) {
          scrollToError(`${ColumnKey.DateScheduler}-${errorPayload.field}`);
        }

        // Others
        else {
          scrollToError(errorPayload.key);
        }
      }, 0);
      setTimeout(() => setErrorPayload(null), 5000);
    }
  }, [validation]);

  const sectionOneMarkup = () => (
    <s-stack rowGap="large-300">
      <SectionLayout title={data.name} onBack={onBack}>
        <CustomTextfield
          id={ColumnKey.Name}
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
          id={ColumnKey.GameType}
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
        <s-stack rowGap="base">
          <CustomTextfield
            id={ColumnKey.CreditPerAmount}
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
          <s-checkbox
            label="Set a maximum number of game credits each customer can win per order"
            checked={data.maxCredit != null}
            onInput={(e) => {
              const checked = e.currentTarget.checked;
              setData((prev) => ({ ...prev, maxCredit: checked ? 0 : null }));
            }}
          />
          {data.maxCredit != null && (
            <CustomTextfield
              id={ColumnKey.MaxCredit}
              type="number"
              size="small"
              label="Maximum credits per order"
              min={1}
              currentValue={data.maxCredit ? data.maxCredit.toString() : ""}
              onInput={(value) =>
                setData((prev) => ({
                  ...prev,
                  maxCredit: value === "" ? 0 : Number(value),
                }))
              }
              error={
                errorPayload && errorPayload.key === ColumnKey.MaxCredit
                  ? errorPayload.error
                  : undefined
              }
            />
          )}
          <CreditScopeSelector
            scopedResources={data.scopedResources}
            scopeType={data.scopeType}
            onChange={(scopeType, resources) =>
              setData((prev) => ({
                ...prev,
                scopeType,
                scopedResources: resources,
              }))
            }
          />
        </s-stack>
      </SectionLayout>
      <s-stack rowGap="small">
        <PrizeList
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
      {(data.gameType === 1 || data.gameType === 2) && (
        <GameVisualsCustomization
          visuals={data.gameVisuals}
          onChange={(updated) =>
            setData((prev) => ({
              ...prev,
              gameVisuals: { ...prev.gameVisuals, ...updated },
            }))
          }
          availableFonts={availableFonts}
        />
      )}
      <SectionLayout title="Shopify POS Orders">
        <s-checkbox
          label="Exclude Shopify POS orders from this campaign. Orders placed through Shopify POS will not count towards game credits or qualify for this campaign."
          checked={data.excludePosOrders}
          onInput={(e) => {
            const checked = e.currentTarget.checked;
            setData((prev) => updateState(prev, "excludePosOrders", checked));
          }}
        />
      </SectionLayout>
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
    <div
      className="flex flex-col"
      style={{
        rowGap: "24px",
        height: "100%",
      }}
    >
      <SectionLayout>
        <CustomSelect
          id={ColumnKey.Status}
          label="Status"
          options={Object.values(StatusType)
            .filter(
              (status) =>
                status !== StatusType.Ended && status !== StatusType.Scheduled,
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
      {/* Only the preview sticks */}
      <div style={{ position: "sticky", top: "5px", alignSelf: "flex-start" }}>
        <SectionLayout>
          <GamePreview
            playCount={data.playCount}
            selectedGame={data.gameType}
            prizes={data.prizes}
            settings={settings}
            creditPerAmount={data.creditPerAmount as number}
            scopeType={data.scopeType}
            scopedResources={data.scopedResources}
            gameVisuals={data.gameVisuals}
          />
        </SectionLayout>
      </div>
    </div>
  );

  return (
    <Form>
      <s-stack gap="small">
        <ErrorBanner
          content={bannerState.content as string}
          visible={bannerState.visible}
          onDismiss={setBannerState}
        />

        <div className="flex flex-col gap-4 lg:flex-row lg:gap-4 lg:items-stretch">
          {/* Left column: 2fr */}
          <div className="flex-2">{sectionOneMarkup()}</div>

          {/* Right column: 1fr */}
          <div className="flex-1">{sectionTwoMarkup()}</div>
        </div>
      </s-stack>
    </Form>
  );
};

export default GamificationCampaignForm;
