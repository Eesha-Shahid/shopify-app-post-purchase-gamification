import { ActionFunctionArgs } from "@remix-run/node";
import { createOrderAndPrize } from "app/api";
import { authenticate } from "app/api/shopify.server";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const bodyText = await request.text();
    const payload = JSON.parse(bodyText);
    const [ response ] = await resolveAll([
      createOrderAndPrize("shopxr-test-store.myshopify.com", {
        id: payload.id,
        amountSpent: payload.total_price,
        link: payload.order_status_url
      }),
    ]);
    if (response.error) throw new Error(response.error);
    return prepareSuccessResponse(response.data, "Order And Prize Created Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Create Order And Prize");
  }
};
