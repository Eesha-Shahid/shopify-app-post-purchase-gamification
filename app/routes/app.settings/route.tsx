import { useCallback, useEffect, useState } from "react";
import {
  BlockStack,
  Box,
  Button,
  ButtonGroup,
  Card,
  hsbToHex,
  InlineStack,
  Layout,
  Page,
  Text,
  TextField,
} from "@shopify/polaris";
import {
  Form,
  useActionData,
  useLoaderData,
  useSubmit,
} from "@remix-run/react";
import { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { authenticate } from "app/api/shopify.server";
import DisplaySelect from "app/components/settings/DisplaySelect";
import CustomColorPicker from "app/components/settings/CustomColorPicker";
import SettingsSection from "app/components/settings/SettingsSection";
import GiftIcon from "app/components/settings/GiftIcon";
import { HSBColor, hexToHsb } from "app/utils/hextoHsb";
import ActionButtons from "app/components/settings/ActionButtons";

// Types
interface SettingsData {
  display: string;
  text: string;
  backgroundColor: HSBColor;
  textColor: HSBColor;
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
      backgroundColor: { hue: 0, saturation: 0, brightness: 0 },
      textColor: { hue: 0, saturation: 0, brightness: 1 },
    };

    if (!metafieldValue) {
      return { success: true, settings: defaultSettings };
    }

    const parsedSettings = JSON.parse(metafieldValue);
    return {
      success: true,
      settings: {
        ...parsedSettings,
        backgroundColor: hexToHsb(parsedSettings.backgroundColor),
        textColor: hexToHsb(parsedSettings.textColor),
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
      backgroundColor: hsbToHex(settingsData.bannerBg),
      textColor: hsbToHex(settingsData.bannerTextColor),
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
  const actionData = useActionData<typeof action>();
  const { settings } = useLoaderData<typeof loader>();
  const submit = useSubmit();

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

  const [iconBg, setIconBg] = useState({
    hue: 120,
    brightness: 1,
    saturation: 0,
  });
  const [iconColor, setIconColor] = useState({
    hue: 220,
    brightness: 1,
    saturation: 1,
  });

  // Event Handler Functions
  const toggleToastActive = useCallback(() => {
    setToastActive((active) => !active);
  }, []);

  const handleInputChange = useCallback(
    (newValue: string) => setInputValue(newValue),
    [],
  );

  const handleVerticalPosChange = useCallback(
    (newValue: string) => setVerticalPosVal(newValue),
    [],
  );

  const handleHorizontalPosChange = useCallback(
    (newValue: string) => setHorizontalPosVal(newValue),
    [],
  );

  const handleBannerDisplay = useCallback(
    (newValue: string) => setBannerDisplay(newValue),
    [],
  );

  const handleIconDisplay = useCallback(
    (newValue: string) => setIconDisplay(newValue),
    [],
  );

  // Save Button Logic
  const handleSave = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      const settings = {
        bannerDisplay,
        inputValue,
        bannerBg,
        bannerTextColor,
      };

      const formData = new FormData();
      formData.append("settings", JSON.stringify(settings));
      submit(formData, { method: "POST" });
    },
    [bannerDisplay, inputValue, bannerBg, bannerTextColor, submit],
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

  return (
    <Page fullWidth>
      <Form method="POST" onSubmit={handleSave}>
        {/* HEADER SECTION */}
        <Layout sectioned>
          <Layout.Section>
            <InlineStack align="space-between">
              {/* PAGE HEADING */}
              <Text variant="headingLg" as="h1">
                Settings
              </Text>

              {/* ACTION BUTTONS AT THE PAGE TOP */}
              <ActionButtons />
            </InlineStack>
          </Layout.Section>
        </Layout>

        {/* ANNOUNCEMENT SECTION */}
        <Layout>
          <Layout.Section>
            {/* ANNOUNCEMENT SETTINGS */}
            <SettingsSection title="Announcement Bar">
              {/* BANNER DISPLAY CONTROL */}
              <Box width="250px">
                <DisplaySelect
                  selected={bannerDisplay}
                  onChange={handleBannerDisplay}
                />
              </Box>

              {/* BANNER INNER TEXT */}

              <TextField
                label="Text"
                value={inputValue}
                onChange={handleInputChange}
                autoComplete="off"
              />

              {/* BANNER BACKGROUND COLOR */}

              <CustomColorPicker
                label="Background Color"
                color={bannerBg}
                onChange={setBannerBg}
              />

              {/* BANNER TEXT COLOR */}

              <CustomColorPicker
                label="Text Color"
                color={bannerTextColor}
                onChange={setBannerTextColor}
              />
            </SettingsSection>

            {/* FLOATING WIDGET SETTINGS */}
            <SettingsSection title="Mini Floating Widget">
              {/* GIFT ICON DISPLAY CONTROL */}
              <Box width="250px">
                <DisplaySelect
                  selected={iconDisplay}
                  onChange={handleIconDisplay}
                />
              </Box>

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

              <BlockStack gap="300">
                <Text as="h3" variant="bodyLg">
                  Position On Screen
                </Text>
                <ButtonGroup gap="loose">
                  <Button
                    pressed={position === "left"}
                    variant="tertiary"
                    size="large"
                    onClick={() => setPosition("left")}
                  >
                    Left
                  </Button>
                  <Button
                    pressed={position === "right"}
                    variant="tertiary"
                    size="large"
                    onClick={() => setPosition("right")}
                  >
                    Right
                  </Button>
                </ButtonGroup>
              </BlockStack>

              {/* GIFT ICON VERTICAL POSITION CONTROL */}

              <BlockStack gap="100">
                <Text as="h3" variant="bodyLg">
                  Vertical Position On Screen
                </Text>
                <Box width="150px" paddingBlockStart="200">
                  <TextField
                    type="number"
                    label=""
                    value={verticalPosVal}
                    onChange={handleVerticalPosChange}
                    suffix="%"
                    min={0}
                    max={100}
                    autoComplete="off"
                  />
                </Box>
                <Text as="p" variant="bodyMd" tone="subdued">
                  Set how high or low the widget appears on the screen. (0% is
                  top, 100% is bottom)
                </Text>
              </BlockStack>

              {/* GIFT ICON HORIZONTAL POSITION CONTROL */}

              <BlockStack gap="100">
                <Text as="h3" variant="bodyLg">
                  Horizontal Position On Screen
                </Text>
                <Box width="150px" paddingBlockStart="200">
                  <TextField
                    type="number"
                    label=""
                    value={horizontalPosVal}
                    onChange={handleHorizontalPosChange}
                    suffix="px"
                    min={0}
                    autoComplete="off"
                  />
                </Box>
                <Text as="p" variant="bodyMd" tone="subdued">
                  Add spacing from the left or right edge of the screen. (E.g.
                  20px pushes it inward)
                </Text>
              </BlockStack>
            </SettingsSection>
          </Layout.Section>

          {/* PREVIEW AREA */}
          <Layout.Section variant="oneThird">
            <Box maxWidth="400px" padding="400" paddingBlockStart="800">
              <Card padding="0">
                <BlockStack>
                  {/* PREVIEW HEADING */}
                  <Box paddingBlock="500" paddingInline="300">
                    <Text variant="headingMd" as="h2">
                      Preview
                    </Text>
                  </Box>

                  {/* BANNER */}
                  {bannerDisplay === "enabled" && (
                    <div
                      style={{
                        backgroundColor: hsbToHex(bannerBg),
                        paddingBlock: "10px",
                        paddingInline: "8px",
                      }}
                    >
                      <InlineStack align="center">
                        <span
                          style={{
                            color: hsbToHex(bannerTextColor),
                            fontWeight: "bold",
                            fontSize: "16px",
                            textAlign: "center",
                          }}
                        >
                          {inputValue}
                        </span>
                      </InlineStack>
                    </div>
                  )}

                  {/* CONTENT AREA */}
                  <Box
                    background="bg-surface"
                    paddingInline="400"
                    paddingBlock="800"
                    minHeight="400px"
                    position="relative"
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
                  </Box>
                </BlockStack>
              </Card>
            </Box>
          </Layout.Section>
        </Layout>

        {/* ACTION BUTTONS AT THE PAGE END */}
        <Box paddingBlockEnd="400">
          <BlockStack inlineAlign="end">
            <ActionButtons />
          </BlockStack>
        </Box>
      </Form>
    </Page>
  );
}
