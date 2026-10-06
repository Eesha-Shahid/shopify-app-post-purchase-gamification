import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import {
  useFetcher,
  useRouteLoaderData,
  redirect as rrRedirect,
} from "react-router";
import { ButtonVariant, PageSize, PlanType } from "app/constants/enums";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "app/shopify.server";
import { IRootData } from "../app";
import { Typography } from "app/components";
import { useState, useEffect } from "react";
import { isDevelopmentStore } from "app/api";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session, billing } = await authenticate.admin(request);
  const isTest = await isDevelopmentStore(admin);

  const { hasActivePayment } = await billing.check({
    plans: [PlanType.UsagePlan],
    isTest
  });

  if (!hasActivePayment) {
    const appSlug = process.env.SHOPIFY_ADMIN_APP_SLUG;
    const shop = session.shop.replace(".myshopify.com", "");
    return await billing.request({
      plan: PlanType.UsagePlan,
      isTest,
      returnUrl: `https://admin.shopify.com/store/${shop}/apps/${appSlug}/app/dashboard`,
    });
  }

  // Once authenticated, send them where you want:
  return rrRedirect("/app/dashboard");
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, billing, session } = await authenticate.admin(request);
  const shop = session.shop.replace(".myshopify.com", "");
  const appSlug = process.env.SHOPIFY_ADMIN_APP_SLUG;
  const isTest = await isDevelopmentStore(admin);

  return billing.request({
    plan: PlanType.UsagePlan,
    isTest,
    returnUrl: `https://admin.shopify.com/store/${shop}/apps/${appSlug}/app/dashboard`,
  });
};

export default function Index() {
  const fetcher = useFetcher();
  const isLoading = fetcher.state === "submitting";
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  const rootData = useRouteLoaderData("routes/app") as IRootData | undefined;
  const hasUsageSubscription = rootData?.hasUsageSubscription ?? false;

  const AccessRestricted = () => {
    return (
      <s-page inlineSize={PageSize.Large}>
        <s-section padding="base">
          <s-box paddingBlock="large-200">
            <s-stack
              direction="block"
              alignItems="center"
              alignContent="center"
              justifyContent="center"
              rowGap="small-200"
              blockSize="100%"
            >
              <s-box
                maxInlineSize="200px"
                maxBlockSize="200px"
                overflow="hidden"
              >
                <s-image
                  alt="Access denied icon"
                  src="https://cdn-icons-png.flaticon.com/512/10309/10309213.png"
                  aspectRatio="16/9"
                  objectFit="contain"
                  inlineSize="fill"
                ></s-image>
              </s-box>
              <Typography type="heading" text="Access Restricted" size="base" />

              <s-stack direction="block" alignItems="center" rowGap="small">
                <s-text>
                  This page is inaccessible because your account does not have
                  an active subscription.
                </s-text>
                {!isClient ? (
                  <s-button variant={ButtonVariant.Primary} disabled>
                    Loading…
                  </s-button>
                ) : (
                  <fetcher.Form method="post">
                    <s-button
                      variant={ButtonVariant.Primary}
                      type="submit"
                      disabled={isLoading}
                    >
                      {isLoading
                        ? "Redirecting to billing..."
                        : "Purchase a subscription"}
                    </s-button>
                  </fetcher.Form>
                )}
              </s-stack>
            </s-stack>
          </s-box>
        </s-section>
      </s-page>
    );
  };

  return (
    <s-page
      heading="Shopify Post Purchase Gamification"
      inlineSize={PageSize.Large}
    >
      {hasUsageSubscription ? null : <AccessRestricted />}
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
