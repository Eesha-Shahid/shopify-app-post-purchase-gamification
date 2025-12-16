import type { HeadersFunction, LoaderFunctionArgs } from "@remix-run/node";
import { Link, Outlet, useLoaderData, useRouteError } from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { AppProvider } from "@shopify/shopify-app-remix/react";
import { NavMenu } from "@shopify/app-bridge-react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import { authenticate } from "app/api/shopify.server";
import { resolveAll } from "app/utils";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { createWebhookSubscription, deleteWebhookSubscription } from "app/api";
import { WebhookSubscriptionTopic } from "app/constants/enums";

export type IRootData = {
  hasUsageSubscription: boolean;
}

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, billing } = await authenticate.admin(request);
  const { appSubscriptions } = await billing.check();

  // const subscription = appSubscriptions[0];
  // await billing.cancel({
  //   subscriptionId: subscription.id,
  //   isTest: true,
  //   prorate: true,
  // });

  const hasUsageSubscription = appSubscriptions ? appSubscriptions?.some(sub =>
    sub.lineItems?.some(line =>
      (line.plan.pricingDetails as { terms?: string })?.terms !== undefined
    )
  ) : false;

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

  return { apiKey: process.env.SHOPIFY_API_KEY || "", hasUsageSubscription };
};

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();

  return (
    <AppProvider isEmbeddedApp apiKey={apiKey}>
      <NavMenu>
        <Link to="/app" rel="home">
          Home
        </Link>
        <Link to="/app/dashboard">Dashboard</Link>
        <Link to="/app/gamification-campaigns">
          Gamification Post Purchase Campaign
        </Link>
        <Link to="/app/orders">Orders & Prizes Won</Link>
        <Link to="/app/settings">Settings</Link>
        {/* {hasActivePayment && (
          <>
            <Link to="/app/dashboard">Dashboard</Link>
            <Link to="/app/gamification-campaigns">
              Gamification Post Purchase Campaign
            </Link>
            <Link to="/app/orders">Orders & Prizes Won</Link>
            <Link to="/app/settings">Settings</Link>
          </>
        )} */}
      </NavMenu>
      <Outlet />
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
