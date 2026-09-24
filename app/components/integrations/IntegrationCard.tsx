import { ReactNode } from "react";
import { ButtonVariant } from "app/constants/enums";

interface IntegrationCardProps {
  id: string;
  name: string;
  description: string;
  logoUrl?: string; // swap in the real brand logo asset once available
  connected: boolean;
  connecting?: boolean;
  onConnect: () => void;
  // Rendered inside a modal, only relevant once connected — each
  // integration supplies its own settings content here (event
  // toggles, account info, whatever's specific to it).
  manageContent?: ReactNode;
}

export function IntegrationCard({
  id,
  name,
  description,
  logoUrl,
  connected,
  connecting,
  onConnect,
  manageContent,
}: IntegrationCardProps) {
  const modalId = `integration-modal-${id}`;
  const initials = name.slice(0, 1).toUpperCase();

  return (
    <s-box
      padding="base"
      background="base"
      borderRadius="large"
      borderWidth="base"
      borderColor="base"
    >
      <s-stack direction="block" gap="base">
        <s-stack direction="inline" alignItems="center" gap="small">
          <s-box
            inlineSize="40px"
            blockSize="40px"
            borderRadius="base"
            background="subdued"
            overflow="hidden"
          >
            {logoUrl ? (
              <s-image src={logoUrl} alt={`${name} logo`} objectFit="contain" />
            ) : (
              <s-stack
                direction="block"
                alignItems="center"
                justifyContent="center"
                blockSize="100%"
              >
                <s-text>{initials}</s-text>
              </s-stack>
            )}
          </s-box>
          <s-stack direction="block" gap="none">
            <s-text>{name}</s-text>
            {connected && <s-badge tone="success">Connected</s-badge>}
          </s-stack>
        </s-stack>

        <s-text color="subdued">{description}</s-text>

        {connected ? (
          <s-button variant={ButtonVariant.Secondary} commandFor={modalId} command="--show">
            Manage
          </s-button>
        ) : (
          <s-button
            variant={ButtonVariant.Primary}
            onClick={onConnect}
            loading={connecting}
            disabled={connecting}
          >
            {connecting ? "Connecting..." : "Connect"}
          </s-button>
        )}
      </s-stack>

      {connected && (
        <s-modal id={modalId} heading={`${name} settings`}>
          {manageContent}
        </s-modal>
      )}
    </s-box>
  );
}