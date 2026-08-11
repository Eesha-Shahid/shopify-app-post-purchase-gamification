import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";
import { resolveAll } from "app/utils";
import { SEGMENT_OPTIONS } from "app/constants";
import { SegmentedControl } from "app/components";
import { getShopDetails, initializeWebhooks } from "app/api";
import {
  Outlet,
  useLoaderData,
  useNavigation,
  useLocation,
  isRouteErrorResponse,
} from "react-router";

// Types
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Route } from "./+types/route";

export type IRootData = {
  hasUsageSubscription: boolean;
  ianaTimezone: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, billing } = await authenticate.admin(request);
  const { appSubscriptions } = await billing.check();
  console.log(JSON.stringify(appSubscriptions, null, 2));

  // const subscription = appSubscriptions[0];
  // await billing.cancel({
  //   subscriptionId: subscription.id,
  //   isTest: true,
  //   prorate: true,
  // });
  // console.log("Subscription cancelled for testing purposes:", subscription);

  const originalHasUsageSubscription = appSubscriptions
  ? appSubscriptions?.some((sub) =>
      sub.lineItems?.some(
        (line) =>
          (line.plan.pricingDetails as { terms?: string })?.terms !== undefined,
      ),
    )
  : false;

  const hasUsageSubscription = appSubscriptions
    ? appSubscriptions?.some((sub) =>
        sub.lineItems?.some(
          (line) =>
            (line.plan.pricingDetails as { __typename?: string })
              ?.__typename === "AppUsagePricing",
        ),
      )
    : false;

  console.log({ originalHasUsageSubscription, hasUsageSubscription })

  const [shop] = await resolveAll([getShopDetails(admin)]);
  if (shop.error) throw new Error(shop.error);

  const [webhooksResponse] = await resolveAll([initializeWebhooks(admin)]);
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
    </AppProvider>
  );
}

// Shopify needs Remix to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const isRouteError = isRouteErrorResponse(error);

  const title = isRouteError
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
    ? "Something went wrong"
    : "Unknown Error";

  const message = isRouteError
    ? error.data
    : error instanceof Error
    ? error.message
    : "An unexpected error occurred.";

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>{title}</h1>

        <p style={styles.message}>{message}</p>

        {error instanceof Error && error.stack && (
          <details style={styles.details}>
            <summary style={styles.summary}>View stack trace</summary>
            <pre style={styles.stack}>{error.stack}</pre>
          </details>
        )}

        <div style={styles.actions}>
          <button style={styles.button} onClick={() => window.location.reload()}>
            Reload Page
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    height: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
    padding: "16px",
  },
  card: {
    maxWidth: "500px",
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: "12px",
    padding: "24px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
    border: "1px solid #e5e5e5",
  },
  title: {
    margin: 0,
    marginBottom: "12px",
    fontSize: "22px",
    color: "#d32f2f",
  },
  message: {
    margin: 0,
    marginBottom: "16px",
    color: "#333",
    lineHeight: 1.5,
  },
  details: {
    marginTop: "12px",
    backgroundColor: "#fafafa",
    padding: "10px",
    borderRadius: "6px",
    border: "1px solid #eee",
  },
  summary: {
    cursor: "pointer",
    fontWeight: 500,
    marginBottom: "6px",
  },
  stack: {
    fontSize: "12px",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  },
  actions: {
    marginTop: "20px",
    textAlign: "right",
  },
  button: {
    padding: "8px 14px",
    borderRadius: "6px",
    border: "none",
    backgroundColor: "#000",
    color: "#fff",
    cursor: "pointer",
  },
};

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
