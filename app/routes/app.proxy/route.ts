import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";

// Types
import type { LoaderFunction, LoaderFunctionArgs } from "@remix-run/node";
import { authenticate } from "app/api/shopify.server";
import { getCustomerGameData } from "app/api";

export const loader: LoaderFunction = async ({
  request,
}: LoaderFunctionArgs) => {
  try {
    const { session, storefront } = await authenticate.public.appProxy(request);

    if (!session || !storefront) {
      return prepareFailedResponse("You are not authorized", null, 401);
    }

    const url = new URL(request.url);
    const blockType = url.searchParams.get("block");
    const customerID = url.searchParams.get("id");

    if (!blockType) {
      return prepareFailedResponse("Missing Block Type", null, 400);
    } else if (!customerID) {
      return prepareSuccessResponse(null, "Customer not logged in!");
    }

    const [response] = await resolveAll([
      getCustomerGameData(Number(customerID)),
    ]);
    if (response.error) throw new Error(response.error);

    return prepareSuccessResponse(
      response.data,
      "Customer Game Data Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed To Fetch Customer Game Data");
  }
};
