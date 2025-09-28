import type { HeadersFunction, LoaderFunctionArgs } from "@remix-run/node";
import { Link, Outlet, useLoaderData, useRouteError } from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { AppProvider } from "@shopify/shopify-app-remix/react";
import { NavMenu } from "@shopify/app-bridge-react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import { authenticate } from "app/api/shopify.server";
import { setMetafield } from "app/api";
import { resolveAll } from "app/utils";
import { createMetafieldDefinition } from "app/api/shopify/shopify.server";

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);

  // Set Metafield if does not exist already 
  // This will execute only once
  const [ createMetaFieldResponse ] = await resolveAll([
    createMetafieldDefinition(request, {
      namespace: 'post-purchase-gamification',
      key: 'app-url',
      type: 'single_line_text_field',
    })
  ])
  if (createMetaFieldResponse.error) {
    console.log({ metaFieldError: createMetaFieldResponse.error })
    throw new Error(createMetaFieldResponse.error)
  }

  const [ setMetaFieldResponse ] = await resolveAll([
    setMetafield(request, {
      key: 'app-url',
      value: process.env.SHOPIFY_APP_URL as string,
    })
  ])
  if (setMetaFieldResponse.error) {
    console.log({ metaFieldError: setMetaFieldResponse.error })
    throw new Error(setMetaFieldResponse.error)
  }
  // await getMetafield(request, {
  //   namespace: 'post-purchase-gamification',
  //   key: 'app-url'
  // })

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
        <Link to="/app/gamification-campaigns">Gamification Post Purchase Campaign</Link>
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