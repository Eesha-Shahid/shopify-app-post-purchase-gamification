/**
 * NOTE: SHOPIFY PLUS ONLY
 *
 * This extension is intended for Shopify Plus stores.
 * It is currently not in use and should be revisited/activated
 * once we have Shopify Plus.
 *
 * Until then, leave this extension unused.
 */

import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { getCheckoutProgress } from "@api/index";

const DEFAULT_APP_URL = "https://post-purchase-gamification.shopxr.org";

export default function extension() {
  render(<Extension />, document.body);
}


function Extension() {
  const [creditPerAmount, setCreditPerAmount] = useState<number | null>(null);
  const [hasActiveCampaign, setHasActiveCampaign] = useState<boolean | null>(null);
  const [appUrl, setAppUrl] = useState<string>(DEFAULT_APP_URL);

  const subtotal = shopify.cost.subtotalAmount.value;

  useEffect(() => {
    async function fetchAppUrl() {
      try {
        const { data, errors } = await shopify.query<{
          shop: { metafield: { value: string } | null };
        }>(`#graphql
          query GetAppBackendUrl {
            shop {
              metafield(namespace: "$app:gamification", key: "app_backend_url") {
                value
              }
            }
          }
        `);
        if (errors?.length) return;
        const value = data?.shop?.metafield?.value;
        if (value) setAppUrl(value);
      } catch (err) {
        console.error("Failed to fetch app_backend_url metafield", err);
      }
    }
    fetchAppUrl();
  }, []);

  useEffect(() => {
    async function fetchCampaignProgress() {
      try {
        const token = await shopify.sessionToken.get();
        const result = await getCheckoutProgress(appUrl, token);

        if (result.error || !result.data) {
          setHasActiveCampaign(false);
          return;
        }

        setCreditPerAmount(result.data.creditPerAmount);
        setHasActiveCampaign(true);
      } catch (err) {
        console.error("Failed to fetch checkout progress", err);
        setHasActiveCampaign(false);
      }
    }
    fetchCampaignProgress();
  }, [appUrl]);

  if (hasActiveCampaign === null) return null;
  if (!hasActiveCampaign || !creditPerAmount) return null;

  const subtotalAmount = parseFloat(subtotal.amount);
  const creditsEarned = Math.floor(subtotalAmount / creditPerAmount);
  const remainder = subtotalAmount % creditPerAmount;
  const amountToNextCredit = remainder === 0 ? creditPerAmount : creditPerAmount - remainder;

  return (
    <s-banner tone="info">
      <s-stack gap="small">
        {creditsEarned > 0 && (
          <s-text type="strong">
            🎮 You&apos;ll earn {creditsEarned} game {creditsEarned === 1 ? "credit" : "credits"} with
            this purchase!
          </s-text>
        )}
        <s-text>
          Spend ${amountToNextCredit.toFixed(2)} more to earn{" "}
          {creditsEarned > 0 ? "another" : "your first"} game credit.
        </s-text>
      </s-stack>
    </s-banner>
  );
}