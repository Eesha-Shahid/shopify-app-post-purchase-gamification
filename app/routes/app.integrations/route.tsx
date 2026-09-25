import { useEffect, useState } from "react";
import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { PageLayout } from "app/components";
import { IntegrationCard } from "app/components/integrations/IntegrationCard";
import { KlaviyoSettings } from "app/components/integrations/KlaviyoSettings";
import { authenticate } from "app/shopify.server";
import db from "app/db.server";

interface KlaviyoEventPreference {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
}

interface KlaviyoConnectionState {
  connected: boolean;
  accountName: string | null;
  events: KlaviyoEventPreference[];
}

const DEFAULT_EVENTS: Omit<KlaviyoEventPreference, "enabled">[] = [
  {
    key: "credits_earned",
    name: "Credits Earned",
    description: "Sent when a customer earns game credits from an order.",
  },
  {
    key: "prize_won",
    name: "Prize Won",
    description: "Sent when a customer wins a prize while playing.",
  },
];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  const integration = await db.integration.findUnique({
    where: { shop_provider: { shop: session.shop, provider: "KLAVIYO" } },
  });

  if (!integration) {
    return {
      klaviyo: {
        connected: false,
        accountName: null,
        events: DEFAULT_EVENTS.map((e) => ({ ...e, enabled: true })),
      } satisfies KlaviyoConnectionState,
    };
  }

  const metadata = (integration.metadata as { eventPreferences?: Record<string, boolean> }) ?? {};
  const eventPreferences = metadata.eventPreferences ?? {};

  return {
    klaviyo: {
      connected: true,
      accountName: integration.accountName ?? "Klaviyo account",
      events: DEFAULT_EVENTS.map((e) => ({
        ...e,
        enabled: eventPreferences[e.key] ?? true,
      })),
    } satisfies KlaviyoConnectionState,
  };
};

export default function Integrations() {
  const { klaviyo: initialKlaviyo } = useLoaderData<typeof loader>();
  const disconnectFetcher = useFetcher();

  const [klaviyo, setKlaviyo] = useState<KlaviyoConnectionState>(initialKlaviyo);
  const [isConnecting, setIsConnecting] = useState(false);

  const isDisconnecting = disconnectFetcher.state !== "idle";

  const handleKlaviyoConnect = () => {
    const shop = new URLSearchParams(window.location.search).get("shop");
    window.open(
      `${window.location.origin}/integrations/klaviyo/connect?shop=${shop}`,
      "_top",
    );
  };

  const handleDisconnect = () => {
    disconnectFetcher.submit(
      {},
      { method: "post", action: "/app/integrations/klaviyo/disconnect" },
    );
  };

  const handleToggleEvent = (key: string, next: boolean) => {
    setKlaviyo((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.key === key ? { ...e, enabled: next } : e)),
    }));
  };

  // Properly react to the disconnect fetcher completing, rather than
  // checking fetcher.data inline during render — that pattern doesn't
  // reliably re-render, and doesn't close the modal either.
  useEffect(() => {
    if (disconnectFetcher.data?.success) {
      setKlaviyo({
        connected: false,
        accountName: null,
        events: DEFAULT_EVENTS.map((e) => ({ ...e, enabled: true })),
      });

      // Close the modal explicitly — Polaris's s-modal is closed via
      // its own command mechanism, same pattern used for delete-modal
      // elsewhere in this app.
      const modal = document.getElementById("integration-modal-klaviyo");
      if (modal) {
        (modal as any).hide?.();
      }
    }
  }, [disconnectFetcher.data]);

  return (
    <PageLayout title="Integrations">
      <s-grid gridTemplateColumns="repeat(auto-fill, minmax(280px, 320px))" gap="base">
        <IntegrationCard
          id="klaviyo"
          name="Klaviyo"
          description="Send customer events to Klaviyo and trigger emails when customers earn credits or win prizes."
          logoUrl="/assets/logos/klaviyo-logo.png"
          connected={klaviyo.connected}
          connecting={isConnecting}
          onConnect={handleKlaviyoConnect}
          manageContent={
            klaviyo.connected && klaviyo.accountName ? (
              <KlaviyoSettings
                accountName={klaviyo.accountName}
                events={klaviyo.events}
                isDisconnecting={isDisconnecting}
                onToggleEvent={handleToggleEvent}
                onDisconnect={handleDisconnect}
              />
            ) : null
          }
        />
      </s-grid>
    </PageLayout>
  );
}