import { useEffect, useState } from "react";
import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { PageLayout } from "app/components";
import { IntegrationCard } from "app/components/integrations/IntegrationCard";
import { KlaviyoSettings } from "app/components/integrations/KlaviyoSettings";
import { authenticate } from "app/shopify.server";
import db from "app/db.server";
import { signConnectToken } from "app/utils/klaviyo-integration.server";
import { isFlowLiveAndActive, KlaviyoFlowTrigger } from "app/utils";
import { getFlowInstallStatus } from "app/api";
import { isFeatureEnabled } from "app/utils/feature-flag.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  const klaviyoEnabled = await isFeatureEnabled("klaviyo", session.shop);

  const integration = await db.integration.findUnique({
    where: { shop_provider: { shop: session.shop, provider: "KLAVIYO" } },
  });

  if (!integration) {
    return {
      shop: session.shop,
      connectToken: signConnectToken(session.shop),
      klaviyoEnabled,
      klaviyo: {
        connected: false,
        organizationName: null,
        contactName: null,
        contactEmail: null,
        creditsEarnedInstalled: false,
        prizeWonInstalled: false,
      },
    };
  }

  const metadata =
    (integration.metadata as {
      accountInfo?: {
        organizationName: string | null;
        contactName: string | null;
        contactEmail: string | null;
      };
    }) ?? {};

  const flowStatus = await getFlowInstallStatus(session.shop);

  return {
    shop: session.shop,
    connectToken: signConnectToken(session.shop),
    klaviyoEnabled,
    klaviyo: {
      connected: true,
      organizationName:
        metadata.accountInfo?.organizationName ?? "Klaviyo account",
      contactName: metadata.accountInfo?.contactName ?? null,
      contactEmail: metadata.accountInfo?.contactEmail ?? null,
      creditsEarnedInstalled: flowStatus
        ? isFlowLiveAndActive(flowStatus.creditsEarned)
        : false,
      prizeWonInstalled: flowStatus
        ? isFlowLiveAndActive(flowStatus.prizeWon)
        : false,
    },
  };
};

export default function Integrations() {
  const { klaviyo, shop, connectToken, klaviyoEnabled } =
    useLoaderData<typeof loader>();
  const disconnectFetcher = useFetcher();
  const flowStatusFetcher = useFetcher<{
    success?: boolean;
    error?: string;
    status?: {
      creditsEarned: KlaviyoFlowTrigger[];
      prizeWon: KlaviyoFlowTrigger[];
    };
  }>();

  const [connectionState, setConnectionState] = useState(klaviyo);

  const isDisconnecting = disconnectFetcher.state !== "idle";

  useEffect(() => {
    setConnectionState(klaviyo);
  }, [
    klaviyo.connected,
    klaviyo.contactName,
    klaviyo.contactEmail,
    klaviyo.creditsEarnedInstalled,
    klaviyo.prizeWonInstalled,
  ]);

  // Re-checks live flow status every time the modal is opened, rather
  // than trusting whatever the page loader returned on initial load,
  // which can go stale if the merchant fixes something in Klaviyo and
  // comes straight back to this page to check.
  useEffect(() => {
    if (flowStatusFetcher.data?.success && flowStatusFetcher.data.status) {
      const { creditsEarned, prizeWon } = flowStatusFetcher.data.status;
      setConnectionState((prev) => ({
        ...prev,
        creditsEarnedInstalled: isFlowLiveAndActive(creditsEarned),
        prizeWonInstalled: isFlowLiveAndActive(prizeWon),
      }));
    }
  }, [flowStatusFetcher.data]);

  const handleManageOpen = () => {
    flowStatusFetcher.submit(
      {},
      { method: "post", action: "/app/integrations/klaviyo/check-flows" },
    );
  };

  const handleKlaviyoConnect = () => {
    // Deliberately outside the app.* route tree — nested under app.tsx,
    // this fails with a missing-shop App Bridge error, since connect
    // needs a plain top-level navigation, not an embedded-context request.
    window.open(
      `${window.location.origin}/app/integrations/klaviyo/connect?shop=${shop}&token=${connectToken}`,
      "_top",
    );
  };

  const handleDisconnect = () => {
    const formData = new FormData();
    disconnectFetcher.submit(formData, {
      method: "post",
      action: "/app/integrations/klaviyo/disconnect",
    });
  };

  return (
    <PageLayout title="Integrations">
      <s-grid
        gridTemplateColumns="repeat(auto-fill, minmax(280px, 320px))"
        gap="base"
      >
        {(klaviyoEnabled || connectionState.connected) && (
          <IntegrationCard
            id="klaviyo"
            name="Klaviyo"
            description="Send customer events to Klaviyo and trigger emails when customers earn credits or win prizes."
            logoUrl="/assets/logos/klaviyo-logo.png"
            connected={connectionState.connected}
            onConnect={handleKlaviyoConnect}
            onManageOpen={handleManageOpen}
            manageContent={
              connectionState.connected ? (
                <KlaviyoSettings
                  organizationName={connectionState.organizationName}
                  contactEmail={connectionState.contactEmail}
                  creditsEarnedInstalled={
                    connectionState.creditsEarnedInstalled
                  }
                  prizeWonInstalled={connectionState.prizeWonInstalled}
                  isDisconnecting={isDisconnecting}
                  onDisconnect={handleDisconnect}
                />
              ) : null
            }
          />
        )}
      </s-grid>
    </PageLayout>
  );
}
