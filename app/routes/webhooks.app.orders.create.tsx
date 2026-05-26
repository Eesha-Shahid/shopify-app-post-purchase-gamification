import type { ActionFunctionArgs } from "react-router";
import {
  appUsageRecordCreate,
  createOrderAndPrize,
  getShopDetails,
} from "app/api";
import { authenticate } from "../shopify.server";

import {
  buildGameLink,
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
  signGameToken,
} from "app/utils";
import { error, log } from "app/utils/logger";
import { emailQueue } from "redis/queue";
import { EmailJobData } from "redis/types";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/orders.create.tsx";
  try {
    const { payload, shop, admin } = await authenticate.webhook(request);
    log(ctx, "Received Order Creation Webhook", {
      shop,
      order: {
        id: payload.admin_graphql_api_id.split("/").pop(),
        orderNumber: payload.order_number,
        email: payload.contact_email,
        customerID: payload.customer.admin_graphql_api_id.split("/").pop(),
        spentAmount: payload.subtotal_price,
        gameToken: payload.checkout_token,
      },
    });

    const gameToken = payload.checkout_token;
    const hmac = signGameToken(gameToken);

    let emailQueued = false;
    let usageRecord = null;

    // Creates order and prize record in db
    const createResponse = await createOrderAndPrize(shop, {
      id: payload.admin_graphql_api_id.split("/").pop(),
      orderNumber: payload.order_number,
      customerID: payload.customer.admin_graphql_api_id.split("/").pop(),
      spentAmount: payload.subtotal_price,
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

    if (createResult.error && createResponse.status === 409 || createResponse.status === 422) {
      log(ctx, createResult.error);
      return prepareSuccessResponse(null, createResult.error);
    } else if (createResult.data && createResult.data.remainingCredit >= 1) {
      const errors: string[] = [];

      // 2️⃣ Create Usage Record
      if (admin) {
        // 1️⃣ Send Email
        if (payload.contact_email) {
          try {
            const [shopResponse] = await resolveAll([getShopDetails(admin)]);
            if (shopResponse.error) throw new Error(shopResponse.error);
            
            await emailQueue.add("gamification-link", {
              type: "gamification-link",
              recipient: {
                name: payload.billing_address.name,
                email: payload.contact_email,
              },
              sender: { name: shopResponse.data.name },
              link: buildGameLink(shop, gameToken, hmac),
            } as EmailJobData);
            emailQueued = true;
          } catch (err: any) {
            errors.push(
              `Sending Email to ${payload.contact_email} failed: ${err.message}`,
            );
          }
        }

        try {
          const fee = Number(payload.total_price) * 0.019;
          const [recordCreateResponse] = await resolveAll([
            appUsageRecordCreate(
              admin,
              fee,
              `[Order #${payload.order_number}] Credit order fee - 1.9% of $${payload.total_price}`,
            ),
          ]);

          if (recordCreateResponse.error) {
            errors.push(`App Usage charge for Order #${payload.order_number} failed: ${recordCreateResponse.error}`);
          }

          usageRecord = {
            id: recordCreateResponse.data,
            fee: fee,
          };
        } catch (err: any) {
          errors.push(
            `App Usage Charge for Order #${payload.order_number} failed: ${err.message}`,
          );
        }
      }

      if (errors.length > 0) {
        throw new Error(errors.join(" | "));
      }

      log(ctx, "Successfully Processed Order Creation Webhook", {
        order: createResult.data,
        emailQueued,
        usageRecord,
      });
      return prepareSuccessResponse(
        createResult.data,
        "Order And Prize Created Successfully",
      );
    }
    return prepareSuccessResponse(null, "Order Creationg Webhook Processed Successfully")
  } catch (err) {
    error(
      ctx,
      "Failed To Process Order Creation Webhook",
      `${err} ${500} ${getStatusText(500)}`,
    );
    return prepareFailedResponse(err, "Failed to Create Order And Prize");
  }
};
