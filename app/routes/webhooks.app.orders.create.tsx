import type { ActionFunctionArgs } from "react-router";
import {
  getShopDetails,
  createOrderAndPrize,
  appUsageRecordCreate,
  resolveUsageLineItem,
} from "app/api";
import { authenticate } from "../shopify.server";

import {
  resolveAll,
  signGameToken,
  buildGameLink,
  getStatusText,
  prepareFailedResponse,
  prepareSuccessResponse,
} from "app/utils";
import { error, log } from "app/utils/logger";
import { emailQueue } from "redis/queue";
import { EmailJobData } from "redis/types";
import db from "app/db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const ctx = "webhooks/orders.create.tsx";
  try {
    const { payload, shop, admin } = await authenticate.webhook(request);
    const orderID = payload.admin_graphql_api_id.split("/").pop();
    const customerID = payload.customer?.admin_graphql_api_id?.split("/").pop();

    if (!orderID) {
      log(ctx, "Skipped: order has no id (draft/POS/API order)", {
        shop,
        orderId: payload.admin_graphql_api_id,
      });
      return prepareSuccessResponse(null, "Skipped:  no id on order");
    }
    else if (!customerID) {
      log(ctx, "Skipped: order has no customer (draft/POS/API order)", {
        shop,
        orderId: payload.admin_graphql_api_id,
      });
      return prepareSuccessResponse(null, "Skipped: no customer on order");
    }

    log(ctx, "Received Order Creation Webhook", {
      shop,
      order: {
        id: orderID,
        orderNumber: payload.order_number,
        email: payload.contact_email,
        customerID,
        spentAmount: payload.subtotal_price,
        gameToken: payload.checkout_token,
      },
    });

    // Resolve subscription state once, up front — no order/prize/credit
    // work happens at all if there's no active usage line item.
    let usageLineItem = null;
    if (admin) {
      const [resolveResponse] = await resolveAll([resolveUsageLineItem(admin)]);
      if (resolveResponse.error) throw new Error(resolveResponse.error);
      usageLineItem = resolveResponse.data;
    }

    if (!usageLineItem) {
      log(ctx, "Skipped: shop has no active usage-based subscription", {
        shop,
      });
      return prepareSuccessResponse(
        null,
        "Skipped: no active usage-based subscription",
      );
    }

    const gameToken = payload.checkout_token;
    const hmac = signGameToken(gameToken);

    let emailQueued = false;
    let usageRecord = null;

    const createResponse = await createOrderAndPrize(shop, {
      id: orderID,
      orderNumber: payload.order_number,
      customerID,
      spentAmount: payload.subtotal_price,
      gameToken: payload.checkout_token,
      hmac: hmac,
    });
    const createResult = await createResponse.json();

    if (createResult.error && createResponse.status !== 422)
      throw new Error(createResult.error);

    if (createResult.error && createResponse.status === 422) {
      log(ctx, createResult.error);
      return prepareSuccessResponse(null, createResult.error);
    } 

    if (!createResult.data) {
      log(ctx, createResult.message ?? "No active campaign", { shop });
      return prepareSuccessResponse(null, createResult.message ?? "No active campaign");
    }
    
    const { alreadyExisted, usageChargeId: existingChargeId, remainingCredit } = createResult.data;

    // Order was already created on a prior delivery, AND the charge already went through
    if (alreadyExisted && existingChargeId) {
      log(ctx, "Skipped: order and usage charge already processed", { shop, orderId: payload.admin_graphql_api_id });
      return prepareSuccessResponse(createResult.data, "Already Fully Processed");
    }
    
    if (remainingCredit >= 1) {
      const errors: string[] = [];

      // Only send the email on first creation — don't re-send on a retry
      if (!alreadyExisted && payload.contact_email) {
        try {
          const [shopResponse] = await resolveAll([getShopDetails(admin!)]);
          if (shopResponse.error) throw new Error(shopResponse.error);

          await emailQueue.add("gamification-link", {
            type: "gamification-link",
            recipient: {
              name: payload.billing_address?.name ?? "there",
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
        const [recordCreateResponse] = await resolveAll([
          appUsageRecordCreate(
            admin!,
            {
              id: usageLineItem.id,
              currencyCode:
                usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
            },
            {
              shopMoney: payload.total_price_set.shop_money,
              presentmentMoney: payload.total_price_set.presentment_money,
            },
            `[Order #${payload.order_number}] Credit order fee - 1.9% of ${payload.total_price_set.shop_money.amount} ${payload.total_price_set.shop_money.currency_code}`,
          ),
        ]);

        if (recordCreateResponse.error) {
          errors.push(
            `App Usage charge for Order #${payload.order_number} failed: ${recordCreateResponse.error}`,
          );
        } else {
          usageRecord = { id: recordCreateResponse.data };
          try {
            await db.orderAndPrize.update({
              where: { id: BigInt(orderID) },
              data: { usageChargeId: recordCreateResponse.data },
            });
          } catch (persistErr: any) {
            // Charge succeeded on Shopify's side but we failed to record it.
            // Do NOT push this into `errors` as a charge failure — it isn't one,
            // and doing so risks a retry re-charging this order. Alert separately.
            error(
              ctx,
              `CRITICAL: usage charge ${recordCreateResponse.data} succeeded for Order #${payload.order_number} but failed to persist — retry may double-charge`,
              persistErr,
            );
          }
        }
      } catch (err: any) {
        errors.push(
          `App Usage Charge for Order #${payload.order_number} failed: ${err.message}`,
        );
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
    return prepareSuccessResponse(
      null,
      "Order Creationg Webhook Processed Successfully",
    );
  } catch (err) {
    error(
      ctx,
      "Failed To Process Order Creation Webhook",
      `${err} ${500} ${getStatusText(500)}`,
    );
    return prepareFailedResponse(err, "Failed to Create Order And Prize");
  }
};
