import { useAppBridge } from "@shopify/app-bridge-react";
import { ButtonVariant } from "app/constants/enums";
import {
  ThemeActivationStatus,
  STATUS_BADGE,
  ExtensionInfo,
  getAllActivationStatuses,
  getCheckoutExtensionState,
  formatHandle,
  getActivationDescription,
  hasRealPlacement,
  CHECKOUT_SETUP_STEPS,
  APP_EMBED_SETUP_STEPS,
  APP_BLOCK_SETUP_STEPS,
} from "app/utils/theme-extension";
import { useState, useEffect, useMemo } from "react";

function SetupSteps({ steps }: { steps: string[] }) {
  return (
    <s-ordered-list>
      {steps.map((step) => (
        <s-list-item key={step}>
          <s-text>{step}</s-text>
        </s-list-item>
      ))}
    </s-ordered-list>
  );
}

function InactiveRow({
  name,
  status,
  description,
  badge,
}: {
  name: string;
  status: ThemeActivationStatus;
  description: string;
  badge?: { tone: string; label: string };
}) {
  const resolvedBadge = badge ?? STATUS_BADGE[status];
  const { tone, label } = resolvedBadge;

  return (
    <s-stack
      direction="inline"
      alignItems="center"
      justifyContent="space-between"
      gap="base"
    >
      <s-stack direction="block" gap="none">
        <text className="font-medium">{name}</text>
        <s-text color="subdued">{description}</s-text>
      </s-stack>
      <s-badge tone={tone as "success" | "warning" | "critical"}>
        {label}
      </s-badge>
    </s-stack>
  );
}

export function ExtensionNotice({
  themeEditorUrl,
  cartThemeEditorUrl,
  checkoutEditorUrl,
  currentThemeId,
  themeCompatibility,
  hasExistingCampaign,
  onCampaignButtonClick,
}: {
  themeEditorUrl: string;
  cartThemeEditorUrl: string;
  checkoutEditorUrl: string;
  currentThemeId: string | null;
  themeCompatibility?: { status: string; themeId: string | null; themeName: string | null } | null;
  hasExistingCampaign: boolean;
  onCampaignButtonClick: () => void;
}) {
  const shopify = useAppBridge();
  const [extensions, setExtensions] = useState<ExtensionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const result = (await shopify.app.extensions()) as ExtensionInfo[];
        if (!cancelled) setExtensions(result);
        console.log("raw extensions result:", JSON.stringify(result, null, 2));
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [shopify]);

  const { themeActivations, checkoutExtensions } = useMemo(
    () => getAllActivationStatuses(extensions),
    [extensions],
  );

  const inactiveAppEmbeds = useMemo(
    () =>
      themeActivations.filter(
        (a) => a.kind === "app_embed" && !hasRealPlacement(a, currentThemeId),
      ),
    [themeActivations, currentThemeId],
  );

  const inactiveAppBlocks = useMemo(
    () =>
      themeActivations.filter(
        (a) => a.kind === "app_block" && !hasRealPlacement(a, currentThemeId),
      ),
    [themeActivations, currentThemeId],
  );

  const unresolvedCheckout = useMemo(
    () =>
      checkoutExtensions.filter(
        (ext) => getCheckoutExtensionState(ext) !== "placed",
      ),
    [checkoutExtensions],
  );

  const hasAnyActivations =
    themeActivations.length + checkoutExtensions.length > 0;
  const hasAppEmbedIssues = inactiveAppEmbeds.length > 0;
  // Cart page block is optional — it's shown when incomplete, but doesn't
  // block the "storefront setup complete" state the other two sections do.
  const hasAppBlockIssues = inactiveAppBlocks.length > 0;
  const hasCheckoutIssues = unresolvedCheckout.length > 0;
  const hasRequiredIssues = hasAppEmbedIssues || hasCheckoutIssues;
  const isAllSetUp =
    !loading && !error && hasAnyActivations && !hasRequiredIssues;

  let sectionsRendered = 0;

  return (
    <s-section heading="Storefront setup">

      {loading && (
        <s-stack direction="block" gap="base">
          <s-text color="subdued">Loading extension status…</s-text>
        </s-stack>
      )}

      {!loading && error && (
        <s-banner tone="critical" heading="Could not load extension status">
          <s-text>{error}</s-text>
        </s-banner>
      )}

      {isAllSetUp && (
         <s-banner tone="success" heading="Storefront setup complete!">
          <s-stack direction="block" gap="base">
            <s-text>
              Your ShopXR widgets are enabled. You&apos;re now ready to
              create your first Spend &amp; Win campaign and start
              rewarding your customers.
            </s-text>
            <s-text color="subdued">
              Note: Your widgets and game will only be visible to
              customers when a campaign is live.
            </s-text>
            <s-box>
              <s-button
                variant={ButtonVariant.Primary}
                onClick={onCampaignButtonClick}
              >
                {hasExistingCampaign
                  ? "Manage Gamification Campaign"
                  : "Create Your First Campaign"}
              </s-button>
            </s-box>
          </s-stack>
        </s-banner>
      )}

      {!loading && !error && hasRequiredIssues && (
        <s-stack direction="block" gap="large">
          <s-stack direction="block" gap="small-200">
            <s-text>
              You&apos;re just a few quick steps away from bringing
              gamification to your store! Follow the steps below to
              enable your ShopXR widgets and get started.
            </s-text>
            <s-heading>Enable ShopXR widgets</s-heading>
          </s-stack>

          {hasAppEmbedIssues && (
            <>
              {sectionsRendered++ > 0 && <s-divider />}
              <s-stack direction="block" gap="base">
                <s-heading>Theme app embeds</s-heading>
                <SetupSteps steps={APP_EMBED_SETUP_STEPS} />
                <s-box>
                  <s-button
                    variant={ButtonVariant.Primary}
                    onClick={() => window.open(themeEditorUrl, "_blank")}
                  >
                    Open theme editor
                  </s-button>
                </s-box>
              </s-stack>

              <s-stack direction="block" gap="base">
                {inactiveAppEmbeds.map((item, i) => (
                  <s-stack
                    key={`${item.extensionHandle}:${item.handle}`}
                    direction="block"
                    gap="base"
                  >
                    {i > 0 && <s-divider />}
                    <InactiveRow
                      name={item.name}
                      status="available"
                      description={getActivationDescription(item.handle)}
                    />
                  </s-stack>
                ))}
              </s-stack>
            </>
          )}

          {hasCheckoutIssues && (
            <>
              {sectionsRendered++ > 0 && <s-divider />}
              <s-stack direction="block" gap="base">
                <s-heading>Thank you page setup</s-heading>
                <s-text color="subdued">
                  Display your game on the Thank You page, allowing
                  customers to play instantly for a chance to win prizes
                  after completing their purchase.
                </s-text>
                <SetupSteps steps={CHECKOUT_SETUP_STEPS} />
                <s-box>
                  <s-button
                    variant={ButtonVariant.Primary}
                    onClick={() => window.open(checkoutEditorUrl, "_blank")}
                  >
                    Open thank you page editor
                  </s-button>
                </s-box>
              </s-stack>

              <s-stack direction="block" gap="base">
                {unresolvedCheckout.map((ext, i) => (
                  <s-stack key={ext.handle} direction="block" gap="base">
                    {i > 0 && <s-divider />}
                    <InactiveRow
                      name={formatHandle(ext.handle)}
                      status="available"
                      description="Shows a game to customers after checkout."
                      badge={{ tone: "warning", label: "Not activated" }}
                    />
                  </s-stack>
                ))}
              </s-stack>
            </>
          )}
        </s-stack>
      )}

      {!loading && !error && hasRequiredIssues && hasAppBlockIssues && (
        <s-divider />
      )}

      {/* Optional — shown independently of the required sections above,
        so it doesn't block "storefront setup complete" and still
        surfaces even after the required widgets are done. */}
      {!loading && !error && hasAppBlockIssues && (
        <s-stack direction="block" gap="base">
          <s-heading>(Optional): Cart page setup</s-heading>
          <s-text color="subdued">
            Display a credit progress bar on your cart page to
            encourage customers to spend more and earn additional game
            credits.
          </s-text>
          <SetupSteps steps={APP_BLOCK_SETUP_STEPS} />
          <s-box>
            <s-button
              variant={ButtonVariant.Primary}
              onClick={() => window.open(cartThemeEditorUrl, "_blank")}
            >
              Open cart page editor
            </s-button>
          </s-box>

          <s-stack direction="block" gap="base">
            {inactiveAppBlocks.map((item, i) => (
              <s-stack
                key={`${item.extensionHandle}:${item.handle}`}
                direction="block"
                gap="base"
              >
                {i > 0 && <s-divider />}
                <InactiveRow
                  name={item.name}
                  status="available"
                  description={getActivationDescription(item.handle)}
                />
              </s-stack>
            ))}
          </s-stack>
        </s-stack>
      )}
    </s-section>
  );
}