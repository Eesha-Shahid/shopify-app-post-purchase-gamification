import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";
import { resolveAll } from "app/utils";
import { SEGMENT_OPTIONS } from "app/constants";
import { SegmentedControl } from "app/components";
import { getShopDetails, isDevelopmentStore } from "app/api";
import {
  Outlet,
  useLoaderData,
  useNavigation,
  useLocation,
  isRouteErrorResponse,
  useMatches,
  useFetcher,
} from "react-router";

// Types
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Route } from "./+types/route";
import { PlanType } from "app/constants/enums";
import {
  CHAT_ICON_URL,
  TUTORIAL_ICON_URL,
  WHATSAPP_URL,
} from "app/constants/onboarding";
import { useEffect } from "react";
import db from "app/db.server";
import GetStartedModal from "app/components/common/GetStartedModal";

export type IRootData = {
  hasUsageSubscription: boolean;
  ianaTimezone: string;
  shop: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, billing, session } = await authenticate.admin(request);
  const isTest = await isDevelopmentStore(admin);

  const { hasActivePayment } = await billing.check({
    plans: [PlanType.UsagePlan],
    isTest,
  });

  // const subscription = appSubscriptions[0];
  // await billing.cancel({
  //   subscriptionId: subscription.id,
  //   isTest,
  //   prorate: true,
  // });
  // console.log("Subscription cancelled for testing purposes:", subscription);

  const [shop] = await resolveAll([getShopDetails(admin)]);
  if (shop.error) throw new Error(shop.error);

  const shopRecord = await db.shop.findUnique({
    where: { domain: session.shop },
  });

  return {
    apiKey: process.env.SHOPIFY_API_KEY || "",
    hasUsageSubscription: hasActivePayment,
    hasSeenWelcomePopup: shopRecord?.hasSeenWelcomePopup ?? false,
    shop: shop.data.myshopifyDomain.replace(".myshopify.com", ""),
    ianaTimezone: shop.data.ianaTimezone,
  };
};

export default function App() {
  const { apiKey, hasUsageSubscription, hasSeenWelcomePopup } =
    useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const location = useLocation();
  const matches = useMatches();
  const fetcher = useFetcher();

  // Auto-show the welcome popup once per shop, after they've
  // approved the charge (hasUsageSubscription gates it), using
  // DB flag tracking "has seen welcome popup".
  useEffect(() => {
    if (!hasUsageSubscription || hasSeenWelcomePopup) return;
    const openBtn = document.getElementById(
      "open-get-started-modal",
    ) as HTMLElement | null;
    openBtn?.click();
    fetcher.submit(null, {
      method: "post",
      action: "/api/mark-welcome-popup-seen",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUsageSubscription, hasSeenWelcomePopup]);

  const isLoading =
    navigation.state === "loading" &&
    navigation.location?.pathname !== location.pathname;

  const hideNav = matches.some(
    (match) => (match.handle as { hideNav?: boolean } | undefined)?.hideNav,
  );

  return (
    <AppProvider embedded apiKey={apiKey}>
      {!hideNav && (
        <>
          <SegmentedControl options={SEGMENT_OPTIONS} />
          <s-app-nav>
            {SEGMENT_OPTIONS.map(({ path, label }) => (
              <s-link key={path} href={path}>
                {label}
              </s-link>
            ))}
          </s-app-nav>
        </>
      )}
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

      {/* welcome popup, triggered by the effect above, and
          reused by the tutorial widget below */}
      <GetStartedModal id="get-started-modal" />
      <div style={{ display: "none" }}>
        <s-button
          id="open-get-started-modal"
          commandFor="get-started-modal"
          command="--show"
        />
      </div>

      {/* persistent floating widgets, bottom-right, every page */}
      <div
        style={{
          position: "fixed",
          bottom: "20px",
          right: "20px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "12px",
          zIndex: 1000,
        }}
      >
        <div
          style={{
            position: "relative",
            width: "92px",
            height: "92px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg
            viewBox="0 0 100 100"
            width="92"
            height="92"
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              pointerEvents: "none",
              animation: "shopxr-rotate-text 10s linear infinite",
            }}
          >
            <defs>
              <path
                id="shopxr-get-started-ring"
                d="M 50,50 m -42,0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
              />
            </defs>
            <text fontSize="8.5" letterSpacing="2.5" fill="#202223">
              <textPath href="#shopxr-get-started-ring" startOffset="0">
                GETTING STARTED GUIDE • GETTING STARTED GUIDE •
              </textPath>
            </text>
          </svg>

          <div
            style={{
              position: "relative",
              width: "110px",
              height: "110px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              viewBox="0 0 130 130"
              width="110"
              height="110"
              aria-hidden="true"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                pointerEvents: "none",
                animation: "shopxr-rotate-text 10s linear infinite",
              }}
            >
              <defs>
                <path
                  id="shopxr-get-started-ring"
                  d="M 65,65 m -58,0 a 58,58 0 1,1 116,0 a 58,58 0 1,1 -116,0"
                />
              </defs>
              <text fontSize="8" letterSpacing="2.2" fill="#202223">
                <textPath href="#shopxr-get-started-ring" startOffset="0">
                  GETTING STARTED GUIDE • GETTING STARTED GUIDE •
                </textPath>
              </text>
            </svg>

            <button
              type="button"
              className="shopxr-floating-widget"
              onClick={() => {
                const openBtn = document.getElementById(
                  "open-get-started-modal",
                ) as HTMLElement | null;
                openBtn?.click();
              }}
              aria-label="Get Started Tutorial"
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                border: "none",
                boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                cursor: "pointer",
                padding: 0,
                overflow: "hidden",
                position: "relative",
                zIndex: 1,
              }}
            >
              <img
                src={TUTORIAL_ICON_URL}
                alt="Get Started Tutorial"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </button>
          </div>
        </div>

        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          className="shopxr-floating-widget"
          aria-label="Chat with us"
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          <img
            src={CHAT_ICON_URL}
            alt="Chat with us"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </a>

        <style>
          {`
            .shopxr-floating-widget {
              transition: transform 0.15s ease;
            }
            .shopxr-floating-widget:hover {
              transform: scale(1.08);
            }
            @keyframes shopxr-rotate-text {
              from { transform: rotate(0deg); }
              to { transform: rotate(360deg); }
            }
          `}
        </style>
      </div>
    </AppProvider>
  );
}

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
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gray-50 px-6 py-12"
      style={{
        backgroundImage:
          "radial-gradient(circle at 1px 1px, rgb(0 0 0 / 0.04) 1px, transparent 0)",
        backgroundSize: "24px 24px",
      }}
    >
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-red-100 blur-3xl opacity-60" />

      <div className="relative w-full max-w-md rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-xl shadow-gray-200/50">
        <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-xs font-semibold tracking-wide text-red-600">
          {isRouteError ? `ERROR ${error.status}` : "UNEXPECTED ERROR"}
        </span>

        <div className="mx-auto mt-6 mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-50 ring-1 ring-red-100">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            className="h-9 w-9 text-red-500"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m0 3.75h.008v.008H12v-.008ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
          </svg>
        </div>

        <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-gray-500">
          {message}
        </p>

        {error instanceof Error && error.stack && (
          <details className="mt-6 rounded-lg border border-gray-100 bg-gray-50 p-3 text-left">
            <summary className="cursor-pointer text-xs font-medium text-gray-500 hover:text-gray-700">
              View stack trace
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs text-gray-400">
              {error.stack}
            </pre>
          </details>
        )}

        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            onClick={() => window.location.reload()}
            className="rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-gray-800"
          >
            Reload page
          </button>
          <button
            onClick={() => window.history.back()}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100"
          >
            Go back
          </button>
        </div>

        <div className="mt-8 border-t border-gray-100 pt-5">
          <p className="text-xs text-gray-400">
            If this keeps happening,{" "}
            <s-link href="/app/support">contact support</s-link> or email{" "}
            <s-link
              href={`mailto:info@shopxr.org?subject=${encodeURIComponent(
                `Error: ${title}`,
              )}&body=${encodeURIComponent(message ?? "")}`}
            >
              info@shopxr.org
            </s-link>
          </p>
        </div>
      </div>
    </div>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
