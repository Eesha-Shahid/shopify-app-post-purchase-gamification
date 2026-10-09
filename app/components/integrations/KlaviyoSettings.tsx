import { ButtonVariant, ToneValue } from "app/constants/enums";
import { Typography } from "../common";

const BuildingIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <rect
      x="4"
      y="2"
      width="16"
      height="20"
      rx="1.5"
      stroke="#101010"
      strokeWidth="1.6"
    />
    <rect x="9.5" y="16" width="5" height="6" fill="#101010" />
    <rect x="7" y="5.5" width="2.5" height="2.5" rx="0.4" fill="#101010" />
    <rect x="13.5" y="5.5" width="2.5" height="2.5" rx="0.4" fill="#101010" />
    <rect x="7" y="10" width="2.5" height="2.5" rx="0.4" fill="#101010" />
    <rect x="13.5" y="10" width="2.5" height="2.5" rx="0.4" fill="#101010" />
  </svg>
);

const CheckIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <circle cx="9" cy="9" r="9" fill="#101010" />
    <path
      d="M5 9.2L7.5 11.7L13 6"
      stroke="#fff"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
);

const CrossIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <circle cx="9" cy="9" r="9" fill="#D82C0D" />
    <path
      d="M6 6L12 12M12 6L6 12"
      stroke="#fff"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const DisconnectIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
    <path
      d="M6 2H3.5A1.5 1.5 0 002 3.5v9A1.5 1.5 0 003.5 14H6M10.5 11l3-3-3-3M13.3 8H6"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
);

const KLAVIYO_FLOWS_URL = "https://www.klaviyo.com/library/flows";

interface KlaviyoSettingsProps {
  organizationName: string | null;
  contactEmail: string | null;
  creditsEarnedInstalled: boolean;
  prizeWonInstalled: boolean;
  isDisconnecting: boolean;
  onDisconnect: () => void;
}

export function KlaviyoSettings({
  organizationName,
  contactEmail,
  creditsEarnedInstalled,
  prizeWonInstalled,
  isDisconnecting,
  onDisconnect,
}: KlaviyoSettingsProps) {
  const problemFlows = [
    !creditsEarnedInstalled && "Credits Earned",
    !prizeWonInstalled && "Prize Won",
  ].filter(Boolean) as string[];

  const needsFlowSetup = problemFlows.length > 0;

  return (
    <s-stack direction="block" gap="large">
      <s-box padding="base" background="subdued" borderRadius="large">
        <s-stack
          direction="inline"
          alignItems="center"
          justifyContent="space-between"
          gap="base"
        >
          <s-stack direction="inline" alignItems="center" gap="small">
            <s-box
              inlineSize="36px"
              blockSize="36px"
              borderRadius="base"
              background="subdued"
            >
              <s-stack
                direction="block"
                alignItems="center"
                justifyContent="center"
                blockSize="100%"
              >
                <BuildingIcon />
              </s-stack>
            </s-box>
            <s-stack direction="block" gap="none">
              <Typography type="heading" text={organizationName} size="sm" />
              <s-text color="subdued">{contactEmail}</s-text>
            </s-stack>
          </s-stack>
          <s-badge tone="success">Connected</s-badge>
        </s-stack>
      </s-box>

      {needsFlowSetup && (
        <s-banner tone="warning" heading="Warning">
          <s-text>
            Some steps below still need to be completed before customers can
            receive these emails.
          </s-text>
        </s-banner>
      )}

      <s-stack direction="block" gap="small">
        <Typography type="heading" text="Events sent automatically" size="sm" />

        <s-box
          padding="none"
          borderRadius="large"
          borderWidth="base"
          borderColor="base"
          overflow="hidden"
        >
          <s-stack direction="block" gap="none">
            <s-box
              padding="base"
              background={creditsEarnedInstalled ? "base" : "subdued"}
            >
              <s-stack direction="block" gap="small">
                <s-stack
                  direction="inline"
                  alignItems="center"
                  justifyContent="space-between"
                  gap="base"
                >
                  <s-stack direction="inline" alignItems="center" gap="base">
                    {creditsEarnedInstalled ? <CheckIcon /> : <CrossIcon />}
                    <s-stack direction="block" gap="none">
                      <Typography type="paragraph" text="Credits Earned" size="sm" />
                      <s-text color="subdued">
                        Sent when a customer earns game credits from an order.
                      </s-text>
                    </s-stack>
                  </s-stack>
                  <s-badge
                    tone={creditsEarnedInstalled ? "success" : "warning"}
                  >
                    {creditsEarnedInstalled ? "Live" : "Not set up"}
                  </s-badge>
                </s-stack>
                {!creditsEarnedInstalled && (
                  <s-box>
                    <s-button
                      variant={ButtonVariant.Secondary}
                      onClick={() => window.open(KLAVIYO_FLOWS_URL, "_blank")}
                    >
                      Set up Credits Earned flow
                    </s-button>
                  </s-box>
                )}
              </s-stack>
            </s-box>
            <s-divider />
            <s-box
              padding="base"
              background={prizeWonInstalled ? "base" : "subdued"}
            >
              <s-stack direction="block" gap="small">
                <s-stack
                  direction="inline"
                  alignItems="center"
                  justifyContent="space-between"
                  gap="base"
                >
                  <s-stack direction="inline" alignItems="center" gap="base">
                    {prizeWonInstalled ? <CheckIcon /> : <CrossIcon />}
                    <s-stack direction="block" gap="none">
                      <Typography type="paragraph" text="Prize Won" size="sm" />
                      <s-text color="subdued">
                        Sent when a customer wins a prize while playing.
                      </s-text>
                    </s-stack>
                  </s-stack>
                  <s-badge tone={prizeWonInstalled ? "success" : "warning"}>
                    {prizeWonInstalled ? "Live" : "Not set up"}
                  </s-badge>
                </s-stack>
                {!prizeWonInstalled && (
                  <s-box>
                    <s-button
                      variant={ButtonVariant.Secondary}
                      onClick={() => window.open(KLAVIYO_FLOWS_URL, "_blank")}
                    >
                      Set up Prize Won flow
                    </s-button>
                  </s-box>
                )}
              </s-stack>
            </s-box>
          </s-stack>
        </s-box>
      </s-stack>

      <s-button
        variant={ButtonVariant.Secondary}
        tone={ToneValue.Critical}
        onClick={onDisconnect}
        loading={isDisconnecting}
        disabled={isDisconnecting}
      >
        <s-stack direction="inline" alignItems="center" gap="small">
          <DisconnectIcon />
          {isDisconnecting ? "Disconnecting..." : "Disconnect Klaviyo"}
        </s-stack>
      </s-button>
    </s-stack>
  );
}
