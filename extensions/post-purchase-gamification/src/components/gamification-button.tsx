import {
  Banner,
  BlockStack,
  Button,
  Text,
  useApi,
  useExtensionApi,
  useSubscription,
  Image,
  InlineStack,
  View,
  SkeletonText,
  SkeletonImage,
} from "@shopify/ui-extensions-react/checkout";
import type { IOrder } from "@src/types";
import { useEffect, useState } from "react";
import { getGameDetails } from "@api/index";
import { gifMap } from "@src/utils";

const DEFAULT_APP_URL = "https://post-purchase-gamification.shopxr.org";

const GamificationButton = () => {
  const [credits, setCredits] = useState<number | null>(null);
  const [gameLink, setGameLink] = useState<string | null>(null);
  const [gameType, setGameType] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState<boolean>(false);
  const [appUrl, setAppUrl] = useState<string>(DEFAULT_APP_URL);

  const api = useApi();
  const extensionApi = useExtensionApi();
  const subscription = useSubscription((extensionApi as any).orderConfirmation);
  const orderID = (subscription as any).order.id.split("/").pop();

  // Resolve the app's backend URL from the shop metafield, once, before
  // fetching game details — falls back to the hardcoded production URL
  // if the metafield isn't set yet (e.g. shop hasn't gone through an
  // afterAuth cycle since this feature shipped) or the query fails.
  useEffect(() => {
    async function fetchAppUrl() {
      try {
        const shop = (api as any).shop;
        const shopId = shop?.current?.id ?? shop?.id;

        if (!shopId) return; // keep default

        const response = await fetch("shopify:admin/api/graphql.json", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: `#graphql
              query GetAppBackendUrl {
                shop {
                  metafield(namespace: "gamification", key: "app_backend_url") {
                    value
                  }
                }
              }
            `,
          }),
        });

        const result = await response.json();
        const value = result?.data?.shop?.metafield?.value;
        if (value) setAppUrl(value);
      } catch (err) {
        console.error("Failed to fetch app_backend_url metafield", err);
        // stays on DEFAULT_APP_URL
      }
    }

    fetchAppUrl();
  }, [api]);

  useEffect(() => {
    const timer = setTimeout(() => {
      async function fetchGameDetails() {
        const token = await api.sessionToken.get();
        const result = await getGameDetails(appUrl, orderID, token);

        if (result.error) {
          setError(result.error);
        } else {
          const order = result.data as IOrder;
          if (!order) {
            setExpired(true);
          } else {
            setCredits(order.remainingCredit);
            setGameLink(order.link);
            setGameType(order.gameType);
          }
        }
        setLoading(false);
      }

      fetchGameDetails();
    }, 5000);

    return () => clearTimeout(timer);
  }, [orderID, api.sessionToken, appUrl]);

  if (loading) {
    return (
      <View padding="base" border="base" cornerRadius="base" background="base">
        <BlockStack spacing="base">
          <SkeletonText size="medium" />
          <SkeletonText />
          <SkeletonText />
          <InlineStack inlineAlignment="center" blockAlignment="center" spacing="base">
            <SkeletonImage aspectRatio={1} />
          </InlineStack>
        </BlockStack>
      </View>
    );
  }

  if ((credits !== null && credits < 1) || expired || credits === null) return null;

  if (error) {
    return (
      <Banner title="Error" status="critical">
        <Text>{error ?? "Something's Wrong!"}</Text>
      </Banner>
    );
  }

  const gifSource = gameType && gifMap[gameType] ? `${appUrl}/${gifMap[gameType]}` : null;

  return (
    <View padding="base" border="base" cornerRadius="base" background="base">
      <BlockStack spacing="base">
        <Text size="medium" emphasis="bold">
          🎉 Congratulations!
        </Text>
        <Text>
          You earned{" "}
          <Text emphasis="bold">
            {credits} game {credits === 1 ? "credit" : "credits"}
          </Text>{" "}
          with your order. Play now to claim a free reward!
        </Text>
        <Button kind="primary" to={gameLink}>
          Play to Claim
        </Button>
        <InlineStack inlineAlignment="center" blockAlignment="center" spacing="base">
          {gifSource && (
            <Image source={gifSource} accessibilityDescription="Gamified reward preview" />
          )}
        </InlineStack>
      </BlockStack>
    </View>
  );
};

export default GamificationButton;