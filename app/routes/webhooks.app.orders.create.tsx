import type { ActionFunctionArgs } from "react-router";
import {
  appUsageRecordCreate,
  createOrderAndPrize,
  sendGamificationCampaignLink,
} from "app/api";
import { authenticate } from "../shopify.server";

import {
  buildGameLink,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  signGameToken,
} from "app/utils";

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const { payload, shop, admin } = await authenticate.webhook(request);

    const gameToken = payload.checkout_token;
    const hmac = signGameToken(gameToken);

    // Creates order and prize record in db
    const createResponse = await createOrderAndPrize(shop, {
      id: payload.admin_graphql_api_id.split("/").pop(),
      orderNumber: payload.order_number,
      customerID: payload.customer.admin_graphql_api_id.split("/").pop(),
      amountSpent: payload.total_price,
      gameToken: payload.checkout_token,
      hmac: hmac,
    });
    const createResult = await createResponse.json();
    if (
      createResult.error &&
      createResponse.status !== 409 &&
      createResponse.status !== 422
    )
      throw new Error(createResult.error);

    if (createResult.data && createResult.data.remainingCredit >= 1) {
      if (admin) {
        const [recordCreateResponse] = await resolveAll([
          appUsageRecordCreate(
            admin,
            Number(payload.total_price) * 0.019,
            `[Order #${payload.order_number}] Credit order fee - 1.9% of $${payload.total_price}`,
          ),
        ]);
        if (recordCreateResponse.error) throw new Error(recordCreateResponse.error);
      }

      // Only sends link to email if the email exists
      // if (payload.contact_email) {
      //   const [emailResponse] = await resolveAll([
      //     sendGamificationCampaignLink({
      //       name: payload.billing_address.name,
      //       email: payload.contact_email,
      //       link: buildGameLink(gameToken, hmac),
      //     }),
      //   ]);
      //   if (emailResponse.error) throw new Error(emailResponse.error);
      // }
    }

    return prepareSuccessResponse(
      createResult.data,
      "Order And Prize Created Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Create Order And Prize");
  }
};
