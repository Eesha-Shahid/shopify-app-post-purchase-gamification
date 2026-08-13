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

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, redirect } = await authenticate.admin(request);

  // If the auth helper wants to redirect (for OAuth/reauth), just return that:
  if (redirect) return redirect;

  // Once authenticated, send them where you want:
  return rrRedirect("/app/dashboard");
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);
  const shop = session.shop.replace(".myshopify.com", "");

  try {
    await billing.request({
      plan: PlanType.UsagePlan,
      isTest: true,
      returnUrl: `https://admin.shopify.com/store/${shop}/apps/post-purchase-gamification/app/`,
    });

    return null;
  } catch (error) {
    if (error instanceof Response) {
      const reauthUrl = error.headers.get(
        "x-shopify-api-request-failure-reauthorize-url",
      );
      if (reauthUrl) {
        return new Response(JSON.stringify({ confirmationUrl: reauthUrl }), {
          headers: { "Content-Type": "application/json" },
        });
      }
    }
    return null;
  }
};

export default function Index() {
  const fetcher = useFetcher<{ confirmationUrl?: string }>();
  const { hasUsageSubscription } = useRouteLoaderData(
    "routes/app",
  ) as IRootData;

  const isLoading = fetcher.state !== "idle";
  const confirmationUrl = fetcher.data?.confirmationUrl;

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

                <s-stack direction="block" alignItems="center">
                  {!confirmationUrl ? (
                    <fetcher.Form method="post">
                      <s-button
                        variant={ButtonVariant.Primary}
                        type="submit"
                        loading={isLoading}
                        disabled={isLoading}
                      >
                        Purchase a subscription
                      </s-button>
                    </fetcher.Form>
                  ) : (
                    <s-button
                      variant={ButtonVariant.Primary}
                      onClick={() => window.open(confirmationUrl, "_blank")}
                    >
                      Go to Shopify to confirm payment
                    </s-button>
                  )}
                </s-stack>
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
