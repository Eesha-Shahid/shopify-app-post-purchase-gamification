import {
  Banner,
  BlockStack,
  Button,
  Text,
  useApi,
  useExtensionApi,
  useSubscription,
  Image,
} from "@shopify/ui-extensions-react/checkout";
import { IOrder } from "@src/types";
import { useEffect, useState } from "react";
import { getGameDetails } from '@api/index';
import { gifMap } from "@src/utils";

const GamifcationButton = () => {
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
  const appUrl = "https://parent-details-choir-modules.trycloudflare.com";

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
          setLoading(false);
        }
      }

      fetchGameDetails();
    }, 5000);

    return () => clearTimeout(timer);
  }, [orderID]);

  if (loading || ((credits !== null && credits < 1) || expired) || credits === null) return null;
  else if (error) {
    <Banner title="Error" status='critical'>
      <Text>{error ?? "Something's Wrong!"}</Text>
    </Banner>
  }

  const gifSource = gameType ? `${appUrl}/${gifMap[gameType]}` : "";
  
  return (
    <Banner title="🎉 Congratulations!" status="success">
      <BlockStack spacing="loose">
        <Text>
          You earned <Text emphasis="bold">{credits} {credits === 1 ? 'credit' : 'credits' }</Text> with your order.
          Play now to claim a free reward!
        </Text>
        <Button appearance="monochrome" to={gameLink}>
          Play to Claim
        </Button>
        {gifSource && <Image source={gifSource} />}
      </BlockStack>
    </Banner>
  );
}

export default GamifcationButton;
