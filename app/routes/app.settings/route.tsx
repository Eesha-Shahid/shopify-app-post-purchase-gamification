import {
  CustomColorPicker,
  CustomSelect,
  CustomTabs,
  CustomTextfield,
  PageLayout,
  SectionLayout,
  Typography,
} from "app/components";
import GiftIcon from "app/components/settings/GiftIcon";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import {
  ActionFunctionArgs,
  Form,
  LoaderFunctionArgs,
  useActionData,
  useBeforeUnload,
  useBlocker,
  useFetcher,
  useLoaderData,
} from "react-router";
import { authenticate } from "app/shopify.server";
import { ButtonVariant, ScreenPosition, ToneValue } from "app/constants/enums";
import { capitalize, resolveAll } from "app/utils";
import { CREATE_APP_METAFIELD } from "app/api/shopify/mutation";
import { GET_METAFIELD_VALUE } from "app/api/shopify/query";
import { getMetafieldValue } from "app/api";

// Types
interface SettingsData {
  // Announcement bar
  bannerDisplay: string;
  inputValue: string;
  bannerBg: string;
  bannerTextColor: string;

  // Widget
  iconDisplay: string;
  iconBg: string;
  iconColor: string;
  position: ScreenPosition;
  verticalPosVal: string;
  horizontalPosVal: string;
}

// Loader function to fetch saved settings from metafields
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  try {
    const [announcementResponse, widgetResponse] = await resolveAll([
      getMetafieldValue(admin, "announcement_bar_settings"),
      getMetafieldValue(admin, "widget_settings"),
    ]);
    if (announcementResponse.error) throw new Error(announcementResponse.error);
    else if (widgetResponse.error) throw new Error(widgetResponse.error);

    const parsedAnnouncementSettings = JSON.parse(announcementResponse.data);
    const parsedWidgetSettings = JSON.parse(widgetResponse.data);

    const settings: SettingsData = {
      bannerDisplay: parsedAnnouncementSettings.bannerDisplay ?? "enabled",
      inputValue: parsedAnnouncementSettings.inputValue ?? "Shop, Play and Win",
      bannerBg: parsedAnnouncementSettings.bannerBg ?? "#000000",
      bannerTextColor: parsedAnnouncementSettings.bannerTextColor ?? "#ffffff",

      iconDisplay: parsedWidgetSettings.iconDisplay ?? "enabled",
      iconBg: parsedWidgetSettings.iconBg ?? "#000000",
      iconColor: parsedWidgetSettings.iconColor ?? "#ffffff",
      position: parsedWidgetSettings.position ?? ScreenPosition.Right,
      verticalPosVal: parsedWidgetSettings.verticalPosVal ?? "10",
      horizontalPosVal: parsedWidgetSettings.horizontalPosVal ?? "20",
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
      settings: {
        bannerDisplay: "enabled",
        inputValue: "Shop, Play and Win",
        bannerBg: "#000000",
        bannerTextColor: "#ffffff",

        iconDisplay: "enabled",
        iconBg: "#000000",
        iconColor: "#ffffff",
        position: ScreenPosition.Right,
        verticalPosVal: "10",
        horizontalPosVal: "20",
      },
    };
  }
};

// Action function runs when Save button is clicked.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  try {
    // Fetch the app Installation ID
    const appQuery = `
      query {
        currentAppInstallation {
          id
        }
      }
    `;
    const appResponse = await admin.graphql(appQuery);

    if (!appResponse.ok) {
      throw new Error(
        `Failed to fetch app installation ID. Status: ${appResponse.status}`,
      );
    }

    const appResult = await appResponse.json();
    const ownerId = appResult.data.currentAppInstallation.id;
    const formData = await request.formData();
    const settingsData = JSON.parse(formData.get("settings") as string);

    // Object for announcement bar settings
    const announcementSettings = {
      bannerDisplay: settingsData.bannerDisplay,
      inputValue: settingsData.inputValue,
      bannerBg: settingsData.bannerBg,
      bannerTextColor: settingsData.bannerTextColor,
    };

    // Object for widget settings
    const widgetSettings = {
      iconDisplay: settingsData.iconDisplay,
      iconBg: settingsData.iconBg,
      iconColor: settingsData.iconColor,
      position: settingsData.position,
      verticalPosVal: settingsData.verticalPosVal,
      horizontalPosVal: settingsData.horizontalPosVal,
    };

    // Save to Shopify Metafields using GraphQl
    const announcementResponse = await admin.graphql(CREATE_APP_METAFIELD, {
      variables: {
        metafields: [
          {
            namespace: "gamification_app",
            key: "announcement_bar_settings",
            type: "json",
            value: JSON.stringify(announcementSettings),
            ownerId: ownerId,
          },
        ],
      },
    });

    const announcementResult = await announcementResponse.json();

    const widgetResponse = await admin.graphql(CREATE_APP_METAFIELD, {
      variables: {
        metafields: [
          {
            namespace: "gamification_app",
            key: "widget_settings",
            type: "json",
            value: JSON.stringify(widgetSettings),
            ownerId: ownerId,
          },
        ],
      },
    });

    const widgetResult = await widgetResponse.json();

    const errors =
      announcementResult.data.metafieldsSet.userErrors.length > 0
        ? announcementResult.data.metafieldsSet.userErrors
        : widgetResult.data.metafieldsSet.userErrors.length > 0
          ? widgetResult.data.metafieldsSet.userErrors
          : null;

    if (errors) {
      return {
        success: false,
        message: "Failed to save settings",
        errors: errors,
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
  const [currentSettings, setCurrentSettings] = useState<SettingsData>(settings);
  const [savedSettings, setSavedSettings] = useState<SettingsData>(settings);

  const isSubmitting =
    ["submitting"].includes(fetcher.state) && fetcher.formMethod === "POST";

  // Clamp & parse user inputs for horizontal & vertical icon position
  const vPercent = Math.min(100, Math.max(0, Number(currentSettings.verticalPosVal) || 0));
  const hPx = Math.max(0, Number(currentSettings.horizontalPosVal) || 0);

  // For handling navigation in case of DIRTY
  const [pendingBlocker, setPendingBlocker] = useState<ReturnType<typeof useBlocker> | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(currentSettings) !== JSON.stringify(savedSettings),
    [currentSettings, savedSettings],
  );

  // Block internal navigation
  const blocker = useBlocker(isDirty);
  useEffect(() => {
    if (blocker.state === "blocked") {
      setPendingBlocker(blocker);

      const openBtn = document.getElementById("open-unsaved-modal") as any;
      openBtn?.click();
    }
  }, [blocker]);

  // Warn on browser unload
  useBeforeUnload((event) => {
    if (isDirty) {
      event.preventDefault();
      event.returnValue = "";
    }     
  });

  const handleChange = useCallback(
      (value: unknown, fieldName: keyof SettingsData) => {
        setCurrentSettings((prev) => ({
          ...prev,
          [fieldName]: value as any,
        }));
      },
      [],
    );

  // Save Button Logic
  const handleSave = useCallback(() => {
    const formData = new FormData();
    formData.append("settings", JSON.stringify(currentSettings));
    fetcher.submit(formData, { method: "POST" });
  }, [
    currentSettings,
    fetcher,
  ]);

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
  }, [fetcher.data, currentSettings]);

  const actions = {
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: handleSave,
      loading: isSubmitting,
    },
  };

  const renderForm = () => (
    <Form>
      <s-stack direction="block" gap="base">
        <s-grid gridTemplateColumns="2fr 1fr" gap="base">
          <s-stack rowGap="large-300">
            {/* ANNOUNCEMENT SECTION */}
            <SectionLayout title="Announcement Bar">
              {/* BANNER DISPLAY CONTROL */}
              <CustomSelect
                label="Display"
                width="200px"
                currentValue={currentSettings.bannerDisplay}
                onChange={(value) => handleChange(value, "bannerDisplay")}
                options={[
                  { label: "Enabled", value: "enabled" },
                  { label: "Disabled", value: "disabled" },
                ]}
              />

              {/* BANNER INNER TEXT */}

              <CustomTextfield
                label="Text"
                currentValue={currentSettings.inputValue}
                onInput={(value) => handleChange(value, 'inputValue')}
              />

              {/* BANNER BACKGROUND COLOR */}

              <CustomColorPicker
                label="Background Color"
                color={currentSettings.bannerBg}
                onChange={(value) => handleChange(value, 'bannerBg')}
              />

              {/* BANNER TEXT COLOR */}

              <CustomColorPicker
                label="Text Color"
                color={currentSettings.bannerTextColor}
                onChange={(value) => handleChange(value, 'bannerTextColor')}
              />
            </SectionLayout>

            {/* FLOATING WIDGET SETTINGS */}
            <SectionLayout title="Mini Floating Widget">
              {/* GIFT ICON DISPLAY CONTROL */}
              <CustomSelect
                label="Display"
                width="200px"
                currentValue={currentSettings.iconDisplay}
                onChange={(value) => handleChange(value, 'iconDisplay')}
                options={[
                  { label: "Enabled", value: "enabled" },
                  { label: "Disabled", value: "disabled" },
                ]}
              />

              {/* GIFT ICON BACKGROUND COLOR */}

              <CustomColorPicker
                label="Background Color"
                color={currentSettings.iconBg}
                onChange={(value) => handleChange(value, 'iconBg')}
              />

              {/* GIFT ICON COLOR */}

              <CustomColorPicker
                label="Icon Color"
                color={currentSettings.iconColor}
                onChange={(value) => handleChange(value, 'iconColor')}
              />

              {/* GIFT ICON Position CONTROLS */}
              <CustomTabs
                label="Position On Screen"
                options={Object.values(ScreenPosition).map((position) => ({
                  label: capitalize(position),
                  value: position,
                }))}
                currentValue={currentSettings.position}
                onChange={(value) => handleChange(value as ScreenPosition, 'position')}
              />

              {/* GIFT ICON VERTICAL POSITION CONTROL */}

              <CustomTextfield
                label="Vertical Position On Screen"
                detail="Set how high or low the widget appears on the screen.
                (0% is top, 100% is bottom)"
                width="140px"
                type="number"
                currentValue={currentSettings.verticalPosVal}
                onChange={(value) => handleChange(value, 'verticalPosVal')}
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
                width="140px"
                type="number"
                currentValue={currentSettings.horizontalPosVal}
                onChange={(value) => handleChange(value, 'horizontalPosVal')}
                min={0}
                max={100}
                suffix="px"
                inputMode="numeric"
              />
            </SectionLayout>
          </s-stack>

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
              <Typography size='base' text="Preview" style={{ padding: "10px 20px",  }}/>

              {/* BANNER */}
              {currentSettings.bannerDisplay === "enabled" && (
                <div
                  style={{
                    backgroundColor: currentSettings.bannerBg,
                    marginTop: "10px",
                    paddingBlock: "10px",
                    paddingInline: "8px",
                  }}
                >
                  <s-stack alignItems="center">
                    <span
                      style={{
                        color: currentSettings.bannerTextColor,
                        fontWeight: "bold",
                        fontSize: "16px",
                        textAlign: "center",
                      }}
                    >
                      {currentSettings.inputValue}
                    </span>
                  </s-stack>
                </div>
              )}

              {/* CONTENT AREA */}
              <div
                style={{
                  position: "relative",
                  paddingInline: "24px",
                  paddingBlock: "48px",
                  minHeight: "400px",
                }}
              >
                {/* GIFT ICON */}
                {currentSettings.iconDisplay === "enabled" && (
                  <GiftIcon
                    top={vPercent}
                    side={currentSettings.position}
                    offset={hPx}
                    bgColor={currentSettings.iconBg}
                    iconColor={currentSettings.iconColor}
                  />
                )}
              </div>
            </s-stack>
          </s-box>
        </s-grid>
      </s-stack>
    </Form>
  )

  return (
    <PageLayout title="Settings" primaryAction={actions.primary}>
      {renderForm()}
      <div style={{ display: 'none' }}>
        <s-button
          id="open-unsaved-modal"
          commandFor="unsaved-modal-settings"
          command="--show"
        />
      </div>
      <s-modal id="unsaved-modal-settings" heading="Unsaved Changes">
        <s-text>
          You have unsaved changes. If you leave now, your changes will be lost.
          Are you sure you want to continue without saving?
        </s-text>
        <s-button
          slot="secondary-actions"
          onClick={() => {
            pendingBlocker?.reset?.();
            setPendingBlocker(null);
          }}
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
            pendingBlocker?.proceed?.();
            setPendingBlocker(null);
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
