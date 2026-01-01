import {
  CustomColorPicker,
  CustomSelect,
  CustomTextfield,
  PageLayout,
} from "app/components";
import GiftIcon from "app/components/settings/GiftIcon";
import { useCallback, useEffect, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import {
  ActionFunctionArgs,
  Form,
  LoaderFunctionArgs,
  useActionData,
  useFetcher,
  useLoaderData,
} from "react-router";
import { authenticate } from "app/shopify.server";

// Types
interface SettingsData {
  display: string;
  text: string;
  backgroundColor: string;
  textColor: string;
}

// Loader function to fetch saved settings from metafields
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  try {
    const appQuery = `
      query {
        currentAppInstallation {
          id
          metafield(namespace: "gamification_app", key: "announcement_bar_settings") {
            value  
          }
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
    const metafieldValue =
      appResult.data.currentAppInstallation.metafield?.value;

    const defaultSettings: SettingsData = {
      display: "enabled",
      text: "Shop, Play and Win",
      backgroundColor: "#000000",
      textColor: "#ffffff",
    };

    if (!metafieldValue) {
      return { success: true, settings: defaultSettings };
    }

    const parsedSettings = JSON.parse(metafieldValue);
    return {
      success: true,
      settings: {
        ...parsedSettings,
        backgroundColor: parsedSettings.backgroundColor,
        textColor: parsedSettings.textColor,
      },
    };
  } catch (error) {
    console.error("Error fetching settings: ", error);
    return {
      success: false,
      message: "An error occurred while fetching settings.",
      settings: {
        display: "enabled",
        text: "Shop, Play and Win",
        backgroundColor: { hue: 0, saturation: 0, brightness: 0 },
        textColor: { hue: 0, saturation: 0, brightness: 1 },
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
      display: settingsData.bannerDisplay,
      text: settingsData.inputValue,
      backgroundColor: settingsData.bannerBg,
      textColor: settingsData.bannerTextColor,
    };

    // Save to Shopify Metafields using GraphQl
    const metafieldMutation = `
      mutation CreateAppDataMetafield($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const response = await admin.graphql(metafieldMutation, {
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

    const result = await response.json();

    if (result.data.metafieldsSet.userErrors.length === 0) {
      return {
        success: true,
        message: "Settings saved successfully!",
      };
    } else {
      return {
        success: false,
        message: "Failed to save settings",
        errors: result.data.metafieldsSet.userErrors,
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
  const actionData = useActionData<typeof action>();
  const { settings } = useLoaderData<typeof loader>();

  const isLoading =
    ["loading", "submitting"].includes(fetcher.state) &&
    fetcher.formMethod === "POST";

  // Gift Icon Position State
  const [position, setPosition] = useState<"left" | "right">("right");

  // Toast Visibility State
  const [toastActive, setToastActive] = useState(false);

  // Text Field States
  const [inputValue, setInputValue] = useState(settings.text);
  const [verticalPosVal, setVerticalPosVal] = useState("10");
  const [horizontalPosVal, setHorizontalPosVal] = useState("20");

  // Clamp & parse user inputs for horizontal & vertical icon position
  const vPercent = Math.min(100, Math.max(0, Number(verticalPosVal) || 0));
  const hPx = Math.max(0, Number(horizontalPosVal) || 0);

  // Display states for Announcement Bar and Gift Icon
  const [bannerDisplay, setBannerDisplay] = useState(settings.display);
  const [iconDisplay, setIconDisplay] = useState("enabled");

  // Color picker states
  const [bannerBg, setBannerBg] = useState(settings.backgroundColor);
  const [bannerTextColor, setBannerTextColor] = useState(settings.textColor);

  const [iconBg, setIconBg] = useState("#ffffff");
  const [iconColor, setIconColor] = useState("#0066ff");

  // Event Handler Functions
  const toggleToastActive = useCallback(() => {
    setToastActive((active) => !active);
  }, []);

  // Save Button Logic
  const handleSave = useCallback(
    () => {
      const settings = {
        bannerDisplay,
        inputValue,
        bannerBg,
        bannerTextColor,
      };

      const formData = new FormData();
      formData.append("settings", JSON.stringify(settings));
      fetcher.submit(formData, { method: "POST" });
    },
    [bannerDisplay, inputValue, bannerBg, bannerTextColor, fetcher],
  );

  // Use Effect to show the toast when actionData is present
  useEffect(() => {
    if (actionData) {
      setToastActive(true);
    }
  }, [actionData]);

  // Show Toast Message
  if (actionData && toastActive === true) {
    shopify.toast.show(actionData.message, {
      duration: 3000,
      onDismiss: toggleToastActive,
      isError: !actionData.success,
    });
  }

  const actions = {
    primary: {
      content: "Save",
      accessibilityLabel: "Save action label",
      onClick: handleSave,
      loading: isLoading,
    },
  }

  return (
    <PageLayout
      title="Settings"
      primaryAction={actions.primary}
    >
      <Form>
        <s-stack direction="block" gap="base">
          <s-grid gridTemplateColumns="2fr 1fr" gap="base">
            <s-stack rowGap="large-300">
              {/* ANNOUNCEMENT SECTION */}
              <s-stack rowGap="large-200">
                <text style={{ fontSize: "1rem", fontWeight: "400" }}>
                  Announcement
                </text>
                <s-box
                  padding="large-200"
                  background="base"
                  borderRadius="base"
                  borderWidth="base"
                  borderColor="base"
                >
                  <s-stack rowGap="large-400">
                    {/* BANNER DISPLAY CONTROL */}
                    <CustomSelect
                      label="Display"
                      currentValue={bannerDisplay}
                      onChange={setBannerDisplay}
                      options={[
                        { label: "Enabled", value: "enabled" },
                        { label: "Disabled", value: "disabled" },
                      ]}
                    />

                    {/* BANNER INNER TEXT */}

                    <CustomTextfield
                      label="Text"
                      currentValue={inputValue}
                      onInput={setInputValue}
                    />

                    {/* BANNER BACKGROUND COLOR */}

                    <CustomColorPicker
                      label="Background Color"
                      color={bannerBg}
                      onChange={setBannerBg}
                    />

                    {/* BANNER TEXT COLOR */}

                    <CustomColorPicker
                      label="Icon Color"
                      color={bannerTextColor}
                      onChange={setBannerTextColor}
                    />
                  </s-stack>
                </s-box>
              </s-stack>

              {/* FLOATING WIDGET SETTINGS */}
              <s-stack rowGap="large-200">
                <text style={{ fontSize: "1rem", fontWeight: "400" }}>
                  Mini Floating Widget
                </text>
                <s-box
                  padding="large-200"
                  background="base"
                  borderRadius="base"
                  borderWidth="base"
                  borderColor="base"
                >
                  <s-stack rowGap="large-400">
                    {/* GIFT ICON DISPLAY CONTROL */}
                    <CustomSelect
                      label="Display"
                      currentValue={iconDisplay}
                      onChange={setIconDisplay}
                      options={[
                        { label: "Enabled", value: "enabled" },
                        { label: "Disabled", value: "disabled" },
                      ]}
                    />

                    {/* GIFT ICON BACKGROUND COLOR */}

                    <CustomColorPicker
                      label="Background Color"
                      color={iconBg}
                      onChange={setIconBg}
                    />

                    {/* GIFT ICON COLOR */}

                    <CustomColorPicker
                      label="Icon Color"
                      color={iconColor}
                      onChange={setIconColor}
                    />

                    {/* GIFT ICON Position CONTROLS */}
                    <s-stack rowGap="small">
                      <s-text>Position On Screen</s-text>
                      <s-stack direction="inline" columnGap="large">
                        <button
                          className={`control ${position === "left" ? "active" : ""}`}
                          onClick={() => setPosition("left")}
                        >
                          Left
                        </button>
                        <button
                          className={`control ${position === "right" ? "active" : ""}`}
                          onClick={() => setPosition("right")}
                        >
                          Right
                        </button>
                      </s-stack>
                    </s-stack>
                    <style>
                      {`
                        .control {
                          border: none;
                          background: transparent;
                          padding: 10px 40px;
                          border-radius: 1.5rem;
                        }

                        .control:hover {
                          cursor: pointer;
                          background: #EBEBEB;
                        }

                        .control.active {
                          background: #EBEBEB;
                        }
                      `}
                    </style>

                    {/* GIFT ICON VERTICAL POSITION CONTROL */}

                    <s-stack rowGap="small">
                      <CustomTextfield
                        label="Vertical Position On Screen"
                        type="number"
                        currentValue={verticalPosVal}
                        onChange={setVerticalPosVal}
                        min={0}
                        max={100}
                        suffix="%"
                        inputMode="numeric"
                      />
                      <s-text color="subdued">
                        Set how high or low the widget appears on the screen.
                        (0% is top, 100% is bottom)
                      </s-text>
                    </s-stack>

                    {/* GIFT ICON HORIZONTAL POSITION CONTROL */}

                    <s-stack rowGap="small">
                      <CustomTextfield
                        label="Horizontal Position On Screen"
                        type="number"
                        currentValue={horizontalPosVal}
                        onChange={setHorizontalPosVal}
                        min={0}
                        max={100}
                        suffix="px"
                        inputMode="numeric"
                      />
                      <s-text color="subdued">
                        Add spacing from the left or right edge of the screen.
                        (E.g. 20px pushes it inward)
                      </s-text>
                    </s-stack>
                  </s-stack>
                </s-box>
              </s-stack>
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
                <text
                  style={{
                    fontSize: "1rem",
                    fontWeight: "400",
                    paddingInline: "20px",
                  }}
                >
                  Preview
                </text>

                {/* BANNER */}
                {bannerDisplay === "enabled" && (
                  <div
                    style={{
                      backgroundColor: bannerBg,
                      marginTop: "10px",
                      paddingBlock: "10px",
                      paddingInline: "8px",
                    }}
                  >
                    <s-stack alignItems="center">
                      <span
                        style={{
                          color: bannerTextColor,
                          fontWeight: "bold",
                          fontSize: "16px",
                          textAlign: "center",
                        }}
                      >
                        {inputValue}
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
                  {iconDisplay === "enabled" && (
                    <GiftIcon
                      top={vPercent}
                      side={position}
                      offset={hPx}
                      bgColor={iconBg}
                      iconColor={iconColor}
                    />
                  )}
                </div>
              </s-stack>
            </s-box>
          </s-grid>
        </s-stack>
      </Form>
    </PageLayout>
  );
}