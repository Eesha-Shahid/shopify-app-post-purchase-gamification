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
  CHECKOUT_SETUP_STEPS,
  THEME_SETUP_STEPS,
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
        <s-text>{name}</s-text>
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
  checkoutEditorUrl,
}: {
  themeEditorUrl: string;
  checkoutEditorUrl: string;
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

  useEffect(() => {
    if (!loading) {
      console.log('raw extensions', extensions);
      console.log('themeActivations', themeActivations);
      console.log('checkoutExtensions', checkoutExtensions);
    }
  }, [loading, extensions, themeActivations, checkoutExtensions]);

  const inactiveTheme = useMemo(
    () => themeActivations.filter((a) => a.status !== "active"),
    [themeActivations],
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
  const hasThemeIssues = inactiveTheme.length > 0;
  const hasCheckoutIssues = unresolvedCheckout.length > 0;
  const hasAnythingToShow = hasThemeIssues || hasCheckoutIssues;
  const isAllSetUp =
    !loading && !error && hasAnyActivations && !hasAnythingToShow;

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
        <s-banner tone="success" heading="You're all set up">
          <s-text>
            Your gamification widgets are active and visible to customers on
            your storefront.
          </s-text>
        </s-banner>
      )}

      {!loading && !error && hasAnythingToShow && (
        <s-stack direction="block" gap="large">
          <s-text>
            Your gamification widgets need to be enabled before customers can
            see them on your storefront.
          </s-text>

          {hasThemeIssues && (
            <>
              <s-stack direction="block" gap="base">
                <s-heading>Theme setup</s-heading>
                <SetupSteps steps={THEME_SETUP_STEPS} />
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
                {inactiveTheme.map((item, i) => (
                  <s-stack
                    key={`${item.extensionHandle}:${item.handle}`}
                    direction="block"
                    gap="base"
                  >
                    {i > 0 && <s-divider />}
                    <InactiveRow
                      name={formatHandle(item.handle)}
                      status={item.status}
                      description={getActivationDescription(item.kind)}
                    />
                  </s-stack>
                ))}
              </s-stack>
            </>
          )}

          {hasThemeIssues && hasCheckoutIssues && <s-divider />}

          {hasCheckoutIssues && (
            <>
              <s-stack direction="block" gap="base">
                <s-heading>Checkout setup</s-heading>
                <SetupSteps steps={CHECKOUT_SETUP_STEPS} />
                <s-box>
                  <s-button
                    variant={ButtonVariant.Primary}
                    onClick={() => window.open(checkoutEditorUrl, "_blank")}
                  >
                    Open checkout editor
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
    </s-section>
  );
}
