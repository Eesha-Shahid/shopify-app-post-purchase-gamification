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

const GamificationButton = () => {
  const [credits, setCredits] = useState<number | null>(null);
  const [gameLink, setGameLink] = useState<string | null>(null);
  const [gameType, setGameType] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState<boolean>(false);

  const api = useApi();
  const extensionApi = useExtensionApi();
  const subscription = useSubscription((extensionApi as any).orderConfirmation);
  const orderID = (subscription as any).order.id.split("/").pop();
  const appUrl = "https://shopify-app-post-purchase-gamification.fly.dev";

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
  }, [orderID, api.sessionToken]);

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

  if (
    (credits !== null && credits < 1) ||
    expired ||
    credits === null
  )
    return null;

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
          You earned {" "}
          <Text emphasis="bold">
            {credits} game {credits === 1 ? "credit" : "credits"}
          </Text>{" "}
          with your order. Play now to claim a free reward!
        </Text>
        <Button kind="primary" to={gameLink}>
          Play to Claim
        </Button>
        <InlineStack
          inlineAlignment="center"
          blockAlignment="center"
          spacing="base"
        >
          {gifSource && (
            <Image
              source={gifSource}
              accessibilityDescription="Gamified reward preview"
            />
          )}
        </InlineStack>
      </BlockStack>
    </View>
  );
};

export default GamificationButton;
