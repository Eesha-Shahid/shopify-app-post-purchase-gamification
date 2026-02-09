import {
  Banner,
  BlockStack,
  Button,
  Text,
  useApi,
  useCartLines,
  useExtensionApi,
  useSubscription,
} from "@shopify/ui-extensions-react/checkout";
import { IOrder } from "@src/types";
import { useEffect, useState } from "react";
import { getGameDetails } from '@api/index';
import { extractAppUrl } from "@src/utils";

const GamificationButton = () => {
  const [credits, setCredits] = useState<number | null>(null);
  const [gameLink, setGameLink] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState<boolean>(false);

  const api = useApi();
  const extensionApi = useExtensionApi();
  const subscription = useSubscription((api as any).orderConfirmation);
  
  console.log('🔍 Extension loaded');
  console.log('📦 Subscription:', subscription);
  console.log('🛒 Extension API:', extensionApi);

  const orderID = (subscription as any).order?.id?.split("/").pop();
  console.log('🆔 Order ID:', orderID);

  useEffect(() => {
    console.log('⏰ useEffect triggered with orderID:', orderID);
    
    if (!orderID) {
      console.error('❌ No orderID found');
      setError('Order ID not found');
      setLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      console.log('⏱️ Timer fired, fetching game details...');
      
      async function fetchGameDetails() {
        try {
          console.log('🔑 Getting session token...');
          const token = await api.sessionToken.get();
          console.log('✅ Token received:', token ? 'YES' : 'NO');
          
          // const appUrl = extractAppUrl(api);
          const appUrl = "https://chi-employer-ddr-idol.trycloudflare.com";
          // const appUrl = "https://shopify-app-post-purchase-gamification.fly.dev"
          console.log('🔗 App URL:', appUrl);
          console.log('📞 Making API call...');
          
          const result = await getGameDetails(appUrl, orderID, token);
          console.log('📥 API Response:', result);

          if (result.error) {
            console.error('❌ Error from API:', result.error);
            setError(result.error);
          } else {
            const order = result.data as IOrder;
            console.log('📊 Order data:', order);
            
            if (!order) {
              console.log('⏳ Order expired');
              setExpired(true);
            } else {
              console.log('✅ Credits:', order.remainingCredit);
              setCredits(order.remainingCredit);
              setGameLink(order.link);
            }
          }
        } catch (err) {
          console.error('💥 Exception in fetchGameDetails:', err);
          setError(String(err));
        } finally {
          setLoading(false);
          console.log('🏁 Loading complete');
        }
      }

      fetchGameDetails();
    }, 5000);

    return () => {
      console.log('🧹 Cleanup: clearing timer');
      clearTimeout(timer);
    };
  }, [orderID]);

  console.log('🎨 Render state:', { loading, credits, expired, error });

  if (loading) {
    console.log('⏳ Showing loading state');
    // return null;
  }
  
  if ((credits !== null && credits < 1) || expired || credits === null) {
    console.log('🚫 Hiding banner - no credits');
    // return null;
  }
  
  if (error) {
    console.log('❌ Showing error banner');
    return (
      <Banner title="Error" status='critical'>
        <Text>{error ?? "Something's Wrong!"}</Text>
      </Banner>
    );
  }
  
  console.log('🎉 Showing success banner');
  return (
    <Banner title="🎉 Congratulations!" status="success">
      <BlockStack spacing="loose">
        <Text>
          You earned 
          {/* <Text emphasis="bold">{credits} {credits === 1 ? 'credit' : 'credits'}</Text> */}
           with your order.
          Play now to claim a free reward!
        </Text>
        <Button appearance="monochrome" to={gameLink}>
          Play to Claim
        </Button>
      </BlockStack>
    </Banner>
  );
}
export default GamificationButton;