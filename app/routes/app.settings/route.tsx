import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "app/shopify.server";
import { ButtonVariant, ScreenPosition, ToneValue } from "app/constants/enums";
import { capitalize, resolveAll } from "app/utils";
import {
  CUSTOMER_LANGUAGES,
  DEFAULT_CUSTOMER_LANGUAGE,
} from "app/constants";
import { getWidgetSettings, updateWidgetSettings } from "app/api";

import {
  BlindBoxIcon,
  CustomColorPicker,
  CustomSelect,
  CustomTabs,
  CustomTextfield,
  GiftIcon,
  PageLayout,
  ScratchCardIcon,
  SectionLayout,
  TreasureBoxIcon,
  Typography,
} from "app/components";

import {
  ActionFunctionArgs,
  Form,
  HeadersFunction,
  LoaderFunctionArgs,
  useBlocker,
  useFetcher,
  useLoaderData,
} from "react-router";
import GachaponIcon from "app/components/games/gachapon/GachaponIcon";
import { boundary } from "@shopify/shopify-app-react-router/server";

// Types
export interface SettingsData {
  // Widget
  iconDisplay: string;
  iconBg: string;
  iconColor: string;
  position: ScreenPosition;
  verticalPosVal: string;
  horizontalPosVal: string;
  widgetType: number;

  // Language customers see the game in
  language: string;
}

export const defaultSettings: SettingsData = {
  iconDisplay: "enabled",
  iconBg: "#000000",
  iconColor: "#FFFFFF",
  position: ScreenPosition.Right,
  verticalPosVal: "25",
  horizontalPosVal: "25",
  widgetType: 1,
  language: DEFAULT_CUSTOMER_LANGUAGE,
};

// Loader function to fetch saved settings from metafields
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  try {
    const [widgetResponse] = await resolveAll([
      getWidgetSettings(session.shop),
    ]);
    if (widgetResponse.error) throw new Error(widgetResponse.error);

    const parsedWidgetSettings = widgetResponse.data;

    const settings: SettingsData = {
      iconDisplay: parsedWidgetSettings
        ? parsedWidgetSettings.iconDisplay
        : defaultSettings.iconDisplay,
      iconBg: parsedWidgetSettings
        ? parsedWidgetSettings.iconBg
        : defaultSettings.iconBg,
      iconColor: parsedWidgetSettings
        ? parsedWidgetSettings.iconColor
        : defaultSettings.iconColor,
      position: parsedWidgetSettings
        ? parsedWidgetSettings.position
        : defaultSettings.position,
      verticalPosVal: parsedWidgetSettings
        ? parsedWidgetSettings.verticalPosVal
        : defaultSettings.verticalPosVal,
      horizontalPosVal: parsedWidgetSettings
        ? parsedWidgetSettings.horizontalPosVal
        : defaultSettings.horizontalPosVal,
      widgetType: parsedWidgetSettings
        ? parsedWidgetSettings.widgetType
        : defaultSettings.widgetType,
      language: parsedWidgetSettings?.language ?? defaultSettings.language,
    };

    return {
      success: true,
      settings: settings,
    };
  } catch (error) {
    console.error("Error fetching settings: ", error);
    return {
      success: false,
      message: "An error occurred while fetching settings.",
      settings: defaultSettings,
    };
  }
};

// Action function runs when Save button is clicked.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  try {
    const formData = await request.formData();
    const settingsData = JSON.parse(formData.get("settings") as string);

    if (
      !CUSTOMER_LANGUAGES.some((lang) => lang.value === settingsData.language)
    ) {
      return {
        success: false,
        message: "Please choose a supported language.",
      };
    }

    const [widgetResponse] = await resolveAll([
      updateWidgetSettings(session.shop, {
        ...settingsData,
        verticalPosVal: Number(settingsData.verticalPosVal),
        horizontalPosVal: Number(settingsData.horizontalPosVal),
      }),
    ]);

    if (widgetResponse.error) {
      return {
        success: false,
        message: "Failed to save settings: " + widgetResponse.error,
        errors: widgetResponse.error,
      };
    } else {
      return {
        success: true,
        message: "Settings saved successfully!",
      };
    }
  } catch (error) {
    console.error("Error saving to metafields:", error);
    return {
      success: false,
      message: "Error saving settings",
      error:
        error instanceof Error ? error.message : "An unknown error occurred.",
    };
  }
};

export default function Settings() {
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const { settings } = useLoaderData<{ settings: SettingsData }>();
  const [currentSettings, setCurrentSettings] =
    useState<SettingsData>(settings);
  const [savedSettings, setSavedSettings] = useState<SettingsData>(settings);

  const isSubmitting =
    ["submitting"].includes(fetcher.state) && fetcher.formMethod === "POST";
  const isSaving =
    isSubmitting && fetcher.formData?.get("formAction") === "save";

  const isDirty = useMemo(
    () => JSON.stringify(currentSettings) !== JSON.stringify(savedSettings),
    [currentSettings, savedSettings],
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
    (value: unknown, fieldName: keyof SettingsData) => {
      setCurrentSettings((prev) => ({
        ...prev,
        [fieldName]: value as unknown as SettingsData[typeof fieldName],
      }));
    },
    [],
  );

  // Save Button Logic
  const handleSave = useCallback(() => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { widgetType, ...settingsWithoutWidgetType } = currentSettings;

    const formData = new FormData();
    formData.append("formAction", "save");
    formData.append("settings", JSON.stringify(settingsWithoutWidgetType));

    fetcher.submit(formData, { method: "POST" });
  }, [currentSettings, fetcher]);

  const handleHide = () => {
    if (blocker.state === "blocked") blocker.reset();
  };

  // Use Effect to show the toast when actionData is present
  useEffect(() => {
    if (fetcher.data?.success) {
      setSavedSettings(currentSettings);
    }

    if (fetcher.data) {
      shopify.toast.show(fetcher.data.message, {
        duration: 3000,
        isError: !fetcher.data.success,
      });
    }
  }, [fetcher.data]);

  const actions = {
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: handleSave,
      loading: isSaving,
      disabled: !isDirty,
    },
  };

  const renderForm = () => (
    <Form>
      <s-stack direction="block" gap="base">
        <s-grid gridTemplateColumns="2fr 1fr" gap="base">
          {/* FLOATING WIDGET SETTINGS */}
          <SectionLayout title="Mini Floating Widget">
            {/* GIFT ICON DISPLAY CONTROL */}
            <CustomSelect
              label="Display"
              width="200px"
              currentValue={currentSettings.iconDisplay}
              onChange={(value) => handleChange(value, "iconDisplay")}
              options={[
                { label: "Enabled", value: "enabled" },
                { label: "Disabled", value: "disabled" },
              ]}
            />

            {/* GIFT ICON BACKGROUND COLOR */}

            <CustomColorPicker
              label="Background Color"
              color={currentSettings.iconBg.toUpperCase()}
              onChange={(value) => handleChange(value.toUpperCase(), "iconBg")}
            />

            {/* GIFT ICON COLOR */}

            <CustomColorPicker
              label="Icon Color"
              color={currentSettings.iconColor.toUpperCase()}
              onChange={(value) =>
                handleChange(value.toUpperCase(), "iconColor")
              }
            />

            {/* GIFT ICON Position CONTROLS */}
            <CustomTabs
              label="Position On Screen"
              options={Object.values(ScreenPosition).map((position) => ({
                label: capitalize(position),
                value: position,
              }))}
              currentValue={currentSettings.position}
              onChange={(value) =>
                handleChange(value as ScreenPosition, "position")
              }
            />

            {/* GIFT ICON VERTICAL POSITION CONTROL */}

            <CustomTextfield
              label="Vertical Position On Screen"
              detail="Set how high or low the widget appears on the screen.
              (0% is top, 100% is bottom)"
              size="small"
              type="number"
              currentValue={currentSettings.verticalPosVal}
              onChange={(value) => handleChange(value, "verticalPosVal")}
              min={0}
              max={100}
              suffix="%"
              inputMode="numeric"
            />

            {/* GIFT ICON HORIZONTAL POSITION CONTROL */}

            <CustomTextfield
              label="Horizontal Position On Screen"
              detail="Add spacing from the left or right edge of the screen.
              (E.g. 20px pushes it inward)"
              size="small"
              type="number"
              currentValue={currentSettings.horizontalPosVal}
              onChange={(value) => handleChange(value, "horizontalPosVal")}
              min={0}
              max={100}
              suffix="px"
              inputMode="numeric"
            />
          </SectionLayout>

          {/* PREVIEW AREA */}
          <s-box
            maxBlockSize="600px"
            paddingBlockStart="large"
            background="base"
            borderRadius="base"
            borderWidth="base"
            borderColor="base"
          >
            <s-stack>
              {/* PREVIEW HEADING */}
              <Typography
                size="base"
                text="Preview"
                style={{ padding: "10px 20px" }}
                type={"heading"}
              />
              <s-divider />

              {/* CONTENT AREA */}
              <div
                style={{
                  position: "relative",
                  paddingInline: "24px",
                  paddingBlock: "10px",
                  minHeight: "400px",
                  height: "400px", // fixed height so % positioning works
                }}
              >
                {currentSettings.iconDisplay === "enabled" ? (
                  currentSettings.widgetType === 1 ? (
                    <TreasureBoxIcon
                      top={Number(currentSettings.verticalPosVal)}
                      side={currentSettings.position}
                      offset={Number(currentSettings.horizontalPosVal)}
                      bgColor={currentSettings.iconBg}
                      iconColor={currentSettings.iconColor}
                      type="px"
                    />
                  ) : currentSettings.widgetType === 2 ? (
                    <BlindBoxIcon
                      top={Number(currentSettings.verticalPosVal)}
                      side={currentSettings.position}
                      offset={Number(currentSettings.horizontalPosVal)}
                      bgColor={currentSettings.iconBg}
                      iconColor={currentSettings.iconColor}
                      type="px"
                    />
                  ) : currentSettings.widgetType === 3 ? (
                    <GiftIcon
                      top={Number(currentSettings.verticalPosVal)}
                      side={currentSettings.position}
                      offset={Number(currentSettings.horizontalPosVal)}
                      bgColor={currentSettings.iconBg}
                      iconColor={currentSettings.iconColor}
                      type="px"
                    />
                  ) : currentSettings.widgetType === 4 ? (
                    <ScratchCardIcon
                      top={Number(currentSettings.verticalPosVal)}
                      side={currentSettings.position}
                      offset={Number(currentSettings.horizontalPosVal)}
                      bgColor={currentSettings.iconBg}
                      iconColor={currentSettings.iconColor}
                      type="px"
                    />
                  ) : currentSettings.widgetType === 5 ? (
                    <GachaponIcon
                      top={Number(currentSettings.verticalPosVal)}
                      side={currentSettings.position}
                      offset={Number(currentSettings.horizontalPosVal)}
                      bgColor={currentSettings.iconBg}
                      iconColor={currentSettings.iconColor}
                      type="px"
                    />
                  ) : null
                ) : null}
              </div>
            </s-stack>
          </s-box>
        </s-grid>

        {/* CUSTOMER LANGUAGE */}
        <SectionLayout title="Language">
          <CustomSelect
            label="Customer language"
            detail="The language your customers see in the games, storefront widgets, checkout block and emails. Prize names and custom prize messages are shown exactly as you entered them."
            width="300px"
            currentValue={currentSettings.language}
            onChange={(value) => handleChange(value, "language")}
            options={CUSTOMER_LANGUAGES}
          />
        </SectionLayout>
      </s-stack>
    </Form>
  );

  return (
    <PageLayout
      title="Settings"
      primaryAction={actions.primary}
      showFooterPrimaryAction
    >
      {renderForm()}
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
          onClick={handleHide}
          commandFor="unsaved-modal-settings"
          command="--hide"
        >
          Cancel
        </s-button>
        <s-button
          slot="primary-action"
          tone={ToneValue.Critical}
          variant={ButtonVariant.Primary}
          onClick={() => {
            if (blocker.state === "blocked") {
              blocker.proceed();
            }
          }}
          commandFor="unsaved-modal-settings"
          command="--hide"
        >
          Leave
        </s-button>
      </s-modal>
    </PageLayout>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};