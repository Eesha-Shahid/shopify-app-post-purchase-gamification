import { ButtonVariant, ToneValue } from "app/constants/enums";
import { useFetcher } from "react-router";

interface KlaviyoEventPreference {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
}

interface KlaviyoSettingsProps {
  accountName: string;
  events: KlaviyoEventPreference[];
  isDisconnecting: boolean;
  onToggleEvent: (key: string, next: boolean) => void;
  onDisconnect: () => void;
}

export function KlaviyoSettings({
  accountName,
  events,
  isDisconnecting,
  onToggleEvent,
  onDisconnect,
}: KlaviyoSettingsProps) {
  const disconnectFetcher = useFetcher();
  return (
    <s-stack direction="block" gap="large">
      <s-text color="subdued">Connected as {accountName}</s-text>

      <s-stack direction="block" gap="base">
        <s-text>Events</s-text>
        <s-text color="subdued">Choose which events get sent to Klaviyo.</s-text>

        <s-stack direction="block" gap="none">
          {events.map((event, i) => (
            <s-stack key={event.key} direction="block" gap="base">
              {i > 0 && <s-divider />}
              <s-stack
                direction="inline"
                alignItems="center"
                justifyContent="space-between"
                gap="base"
              >
                <s-stack direction="block" gap="none">
                  <s-text>{event.name}</s-text>
                  <s-text color="subdued">{event.description}</s-text>
                </s-stack>
                <s-switch
                  checked={event.enabled}
                  onChange={(e) =>
                    onToggleEvent(event.key, (e.target as HTMLInputElement).checked)
                  }
                />
              </s-stack>
            </s-stack>
          ))}
        </s-stack>
      </s-stack>

      <disconnectFetcher.Form method="post" action="/app/integrations/klaviyo/disconnect">
        <s-button
          variant={ButtonVariant.Secondary}
          tone={ToneValue.Critical}
          type="submit"
          loading={disconnectFetcher.state !== "idle"}
          disabled={disconnectFetcher.state !== "idle"}
        >
          {disconnectFetcher.state !== "idle" ? "Disconnecting..." : "Disconnect Klaviyo"}
        </s-button>
      </disconnectFetcher.Form>
    </s-stack>
  );
}