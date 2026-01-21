import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import {
  Outlet,
  useLoaderData,
  useNavigation,
  useRouteError,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";

import { authenticate } from "../shopify.server";
import { resolveAll } from "app/utils";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import {
  createWebhookSubscription,
  deleteWebhookSubscription,
  getShopDetails,
} from "app/api";
import { WebhookSubscriptionTopic } from "app/constants/enums";
import { SEGMENT_OPTIONS } from "app/constants";
import { SegmentedControl } from "app/components";

export type IRootData = {
  hasUsageSubscription: boolean;
  ianaTimezone: string
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, billing } = await authenticate.admin(request);
  const { appSubscriptions } = await billing.check();

  // const subscription = appSubscriptions[0];
  // await billing.cancel({
  //   subscriptionId: subscription.id,
  //   isTest: true,
  //   prorate: true,
  // });

  const hasUsageSubscription = appSubscriptions
    ? appSubscriptions?.some((sub) =>
        sub.lineItems?.some(
          (line) =>
            (line.plan.pricingDetails as { terms?: string })?.terms !==
            undefined,
        ),
      )
    : false;

  const [shop] = await resolveAll([getShopDetails(admin)]);
  if (shop.error) throw new Error(shop.error);

  // Creates Webhook for Order Creation If It Doesn't Exist Already
  const [
    createResponse,
    // deleteResponse
  ] = await resolveAll([
    createWebhookSubscription(
      admin,
      WebhookSubscriptionTopic.ORDERS_CREATE,
      "orders/create",
    ),
    // deleteWebhookSubscription(admin, WebhookSubscriptionTopic.ORDERS_CREATE)
  ]);

  if (createResponse.error) {
    console.error(createResponse.error);
  }
  // if (deleteResponse.error) {
  //   console.error(deleteResponse.error)
  // }

  return {
    apiKey: process.env.SHOPIFY_API_KEY || "",
    hasUsageSubscription,
    ianaTimezone: shop.data.ianaTimezone,
  };
};

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();
  const navigation = useNavigation();

  const isLoading =
    navigation.state !== "idle" &&
    navigation.formAction === undefined && 
    navigation.location?.pathname !== "/app/dashboard";

  return (
    <AppProvider embedded apiKey={apiKey}>
      <SegmentedControl options={SEGMENT_OPTIONS} />
      <s-app-nav>
        <s-link href="/app/dashboard">Dashboard</s-link>
        <s-link href="/app/gamification-campaigns">
          Gamification Post Purchase Campaign
        </s-link>
        <s-link href="/app/orders">Orders & Prizes Won</s-link>
        <s-link href="/app/settings">Settings</s-link>
        <s-link href="/app/support">Support</s-link>
      </s-app-nav>
      {isLoading ? (
        <s-page>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              height: "80vh",
            }}
          >
            <s-spinner accessibilityLabel="Loading" size="large-100" />
          </div>
        </s-page>
      ) : (
        <Outlet />
      )}
      {/* <Outlet /> */}
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
