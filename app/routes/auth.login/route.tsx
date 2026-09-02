import { AppProvider } from "@shopify/shopify-app-react-router/react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Form, useActionData, useLoaderData } from "react-router";

import { login } from "../../shopify.server";
import { loginErrorMessage } from "./error.server";
import { boundary } from "@shopify/shopify-app-react-router/server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const errors = loginErrorMessage(await login(request));
  return { errors };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const errors = loginErrorMessage(await login(request));
  return { errors };
};

export default function Auth() {
  const loaderData = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const { errors } = actionData || loaderData;

  return (
    <AppProvider embedded={false}>
      <s-page>
        <Form method="post">
          <s-section heading="Log in">
            {errors?.shop && (
              <s-banner tone="critical">
                Authentication error. Please return to your Shopify admin and
                open this app from the Apps section or from your app listing to
                continue.
              </s-banner>
            )}

            <p>
              To continue, open this app from your Shopify admin (Apps section
              or from your app listing). Installation and login must start from
              Shopify, and your shop domain will be provided automatically.
            </p>

            <s-button type="submit">Retry login</s-button>
          </s-section>
        </Form>
      </s-page>
    </AppProvider>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};