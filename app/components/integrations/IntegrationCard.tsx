import { ReactNode } from "react";
import { ButtonVariant } from "app/constants/enums";

interface IntegrationCardProps {
  id: string;
  name: string;
  description: string;
  logoUrl?: string;
  connected: boolean;
  onConnect: () => void;
  onManageOpen?: () => void;
  manageContent?: ReactNode;
}

export function IntegrationCard({
  id,
  name,
  description,
  logoUrl,
  connected,
  onConnect,
  onManageOpen,
  manageContent,
}: IntegrationCardProps) {
  const modalId = `integration-modal-${id}`;
  const initials = name.slice(0, 1).toUpperCase();

  return (
    <s-box padding="base" background="base" borderRadius="large" borderWidth="base" borderColor="base">
      <s-stack direction="block" gap="base">
        <s-stack direction="inline" alignItems="center" gap="small">
          <s-box inlineSize="40px" blockSize="40px" borderRadius="base" background="subdued" overflow="hidden">
            {logoUrl ? (
              <s-image src={logoUrl} alt={`${name} logo`} objectFit="contain" />
            ) : (
              <s-stack direction="block" alignItems="center" justifyContent="center" blockSize="100%">
                <text style={{ fontWeight: "bold" }}>{initials}</text>
              </s-stack>
            )}
          </s-box>
          <s-stack direction="block" gap="none">
            <text style={{ fontWeight: "bold" }}>{name}</text>
            {connected && <s-badge tone="success">Connected</s-badge>}
          </s-stack>
        </s-stack>

        <s-text color="subdued">{description}</s-text>

        {connected ? (
          <s-button variant={ButtonVariant.Secondary} commandFor={modalId} command="--show" onClick={onManageOpen}>
            Manage
          </s-button>
        ) : (
          <s-button variant={ButtonVariant.Primary} onClick={onConnect}>
            Connect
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