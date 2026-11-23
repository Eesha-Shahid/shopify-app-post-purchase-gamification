import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { getGameDetails } from "@api/index";
import { gifMap } from "@src/utils";
import type { IOrder } from "@src/types";

const DEFAULT_APP_URL = "https://post-purchase-gamification.shopxr.org";

export default function extension() {
  render(<Extension />, document.body);
}

function Extension() {
  const [credits, setCredits] = useState<number | null>(null);
  const [gameLink, setGameLink] = useState<string | null>(null);
  const [gameType, setGameType] = useState<number | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState<boolean>(false);
  const [appUrl, setAppUrl] = useState<string>(DEFAULT_APP_URL);

  const orderGid = shopify.orderConfirmation.value?.order?.id;
  const orderID = orderGid?.split("/").pop();

  // Editor preview has no real order confirmation to read from.
  const isPreview = !orderGid || orderID === "0";

  useEffect(() => {
    if (isPreview) return;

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
        if (errors?.length) {
          console.error("Failed to fetch app_backend_url metafield", errors);
          return;
        }
        const value = data?.shop?.metafield?.value;
        if (value) setAppUrl(value);
      } catch (err) {
        console.error("Failed to fetch app_backend_url metafield", err);
      }
    }
    fetchAppUrl();
  }, [isPreview]);

  useEffect(() => {
    if (isPreview) return;

    const timer = setTimeout(() => {
      async function fetchGameDetails() {
        const token = await shopify.sessionToken.get();
        let result = await getGameDetails(appUrl, token, Number(orderID));
        let attempts = 1;
        const maxAttempts = 5;

        while ((result.status === 404 || result.status === 425) && attempts < maxAttempts) {
          const ctx = '[Checkout Extension]';
          console.log(`${ctx} Order ${orderID} not ready yet, retry ${attempts}/${maxAttempts}`);
          await new Promise((r) => setTimeout(r, 2000));
          result = await getGameDetails(appUrl, token, Number(orderID));
          attempts++;
        }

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
            setPreviewImageUrl(
              (order as { previewImageUrl?: string }).previewImageUrl ?? null,
            );
          }
        }
        setLoading(false);
      }
      fetchGameDetails();
    }, 5000);

    return () => clearTimeout(timer);
  }, [orderID, appUrl, isPreview]);

  if (isPreview) {
    const gifSource = `${DEFAULT_APP_URL}/${gifMap[1]}`;
    return (
      <s-stack
        padding="base"
        border="base"
        borderRadius="base"
        background="base"
        gap="base"
      >
        <s-text type="strong">🎉 Congratulations!</s-text>
        <s-text>
          You earned <s-text type="strong">3 game credits</s-text> with your
          order. Play now to claim a free reward!
        </s-text>
        <s-button variant="primary" disabled>
          Play to Claim
        </s-button>
        <s-stack
          padding="none"
          gap="none"
          direction="inline"
          justifyContent="center"
          alignItems="center"
        >
          <s-image
            src={gifSource}
            alt="Gamified reward preview"
            loading="lazy"
            aspectRatio="16/9"
            objectFit="contain"
          />
        </s-stack>
        <s-banner tone="info">
          Preview only. Actual credits and rewards depend on the customer&apos;s
          order and your campaign settings.
        </s-banner>
      </s-stack>
    );
  }

  if (loading) {
    return (
      <s-stack
        padding="base"
        border="base"
        borderRadius="base"
        background="base"
        gap="base"
      >
        <s-skeleton-paragraph></s-skeleton-paragraph>
        <s-skeleton-paragraph></s-skeleton-paragraph>
      </s-stack>
    );
  }

  if ((credits !== null && credits < 1) || expired || credits === null)
    return null;

  if (error) {
    return (
      <s-banner heading="Error" tone="critical">
        {error ?? "Something's Wrong!"}
      </s-banner>
    );
  }

  // Campaign-specific preview > default static asset for the game type
  const gifSource = previewImageUrl
    ? previewImageUrl
    : gameType && gifMap[gameType]
      ? `${appUrl}/${gifMap[gameType]}`
      : null;

  return (
    <s-stack
      padding="base"
      border="base"
      borderRadius="base"
      background="base"
      gap="base"
    >
      <s-text type="strong">🎉 Congratulations!</s-text>
      <s-text>
        You earned{" "}
        <s-text type="strong">
          {credits} game {credits === 1 ? "credit" : "credits"}
        </s-text>{" "}
        with your order. Play now to claim a free reward!
      </s-text>
      <s-button variant="primary" href={gameLink ?? undefined}>
        Play to Claim
      </s-button>
      {gifSource && (
        <s-stack
          padding="none"
          gap="none"
          direction="inline"
          justifyContent="center"
          alignItems="center"
        >
          <s-image
            src={gifSource}
            alt="Gamified reward preview"
            loading="lazy"
            aspectRatio="16/9"
            objectFit="contain"
          />
        </s-stack>
      )}
    </s-stack>
  );
}