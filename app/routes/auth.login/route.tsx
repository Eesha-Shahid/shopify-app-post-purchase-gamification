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
      <div
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gray-50 px-6 py-12"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgb(0 0 0 / 0.04) 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-indigo-100 blur-3xl opacity-60" />

        <div className="relative w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-xl shadow-gray-200/50">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50 ring-1 ring-indigo-100">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              className="h-8 w-8 text-indigo-500"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z"
              />
            </svg>
          </div>

          <h1 className="text-xl font-semibold text-gray-900">Log in required</h1>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-gray-500">
            To continue, open this app from your Shopify admin — from the Apps
            section or your app listing. Installation and login must start
            from Shopify.
          </p>

          {errors?.shop && (
            <div className="mt-5 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-left text-sm text-red-700">
              Authentication error. Please return to your Shopify admin and
              open this app from the Apps section to continue.
            </div>
          )}

          <Form method="post" className="mt-8">
            <button
              type="submit"
              className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-gray-800"
            >
              Retry login
            </button>
          </Form>

          <div className="mt-8 border-t border-gray-100 pt-5">
            <p className="text-xs text-gray-400">
              Need help?{" "}
              <s-link
                href="mailto:info@shopxr.org"
              >
                info@shopxr.org
              </s-link>
            </p>
          </div>
        </div>
      </div>
    </AppProvider>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};