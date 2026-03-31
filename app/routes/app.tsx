import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";
import { resolveAll } from "app/utils";
import { SEGMENT_OPTIONS } from "app/constants";
import { SegmentedControl } from "app/components";
import {
  getShopDetails,
  initializeWebhooks,
} from "app/api";
import {
  Outlet,
  useLoaderData,
  useNavigation,
  useRouteError,
  useLocation
} from "react-router";

// Types
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";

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
  // console.log("Subscription cancelled for testing purposes:", subscription);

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

  const [webhooksResponse] = await resolveAll([
    initializeWebhooks(admin),
  ]);
  if (webhooksResponse.error) throw new Error(webhooksResponse.error);

  return {
    apiKey: process.env.SHOPIFY_API_KEY || "",
    hasUsageSubscription,
    ianaTimezone: shop.data.ianaTimezone,
  };
};

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const location = useLocation();

  const isLoading =
    navigation.state === "loading" &&
    navigation.location?.pathname !== location.pathname;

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
