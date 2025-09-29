import type { HeadersFunction, LoaderFunctionArgs } from "@remix-run/node";
import { Link, Outlet, useLoaderData, useRouteError } from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { AppProvider } from "@shopify/shopify-app-remix/react";
import { NavMenu } from "@shopify/app-bridge-react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import { authenticate } from "app/api/shopify.server";
import { resolveAll } from "app/utils";
import { createWebhookSubscription, deleteWebhookSubscription } from "app/api";
import { WebhookSubscriptionTopic } from "app/constants/enums";

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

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

  return { apiKey: process.env.SHOPIFY_API_KEY || "" };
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
