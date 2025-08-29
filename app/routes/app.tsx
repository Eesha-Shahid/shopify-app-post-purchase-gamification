import type { HeadersFunction, LoaderFunctionArgs } from "@remix-run/node";
import { Link, Outlet, useLoaderData, useRouteError } from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { AppProvider } from "@shopify/shopify-app-remix/react";
import { NavMenu } from "@shopify/app-bridge-react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";

import { authenticate } from "../shopify.server";
import AnnouncementBar from "app/components/AnnouncementBar";

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);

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
        <Link to="/app/additional">Additional page</Link>
        <Link to="/app/dashboard">Dashboard</Link>
        <Link to="/app/orders">Orders & Prizes Won</Link>
        <Link to="/app/settings">Settings</Link>
        <Link to="/app/games/flappy_bird">Flappy Bird</Link>
        <Link to="/app/games/whack_a_mole">Whack a Mole</Link>
        <Link to="/app/games/treasure_box">Treasure Box</Link>
        <Link to="/app/games/scratch_card">Scratch Card</Link>
        <Link to="/app/games/blind_box">Blind Box</Link>
        <Link to="/app/games/3d_box">3D Box</Link>
        <Link to="/app/games/3d_lane">3D Lane</Link>
        <Link to="/app/games/claw">Claw Machine</Link>
      </NavMenu>

      {/* STATIC ANNOUNCEMENT BAR */}
      <AnnouncementBar />

      <Outlet />
    </AppProvider>
  );
}

// Shopify needs Remix to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
