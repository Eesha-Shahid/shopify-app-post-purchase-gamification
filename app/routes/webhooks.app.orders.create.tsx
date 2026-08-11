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
    log(ctx, "Authenticated webhook", { shop, hasAdmin: !!admin });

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
      log(ctx, "Resolving usage line item...");
      const [resolveResponse] = await resolveAll([resolveUsageLineItem(admin)]);
      log(ctx, "resolveUsageLineItem result", {
        error: resolveResponse.error,
        errorType: typeof resolveResponse.error,
        hasData: !!resolveResponse.data,
      });
      if (resolveResponse.error) throw new Error(resolveResponse.error);
      usageLineItem = resolveResponse.data;
    } else {
      log(ctx, "No admin context — skipping usage line item resolution");
    }

    if (!usageLineItem) {
      log(ctx, "Skipped: shop has no active usage-based subscription", { shop });
      return prepareSuccessResponse(
        null,
        "Skipped: no active usage-based subscription",
      );
    } else {
      log(ctx, "Usage subscription exists", { usageLineItem: JSON.stringify(usageLineItem) });
    }

    const gameToken = payload.checkout_token;
    const hmac = signGameToken(gameToken);

    let emailQueued = false;
    let usageRecord = null;

    log(ctx, "Calling createOrderAndPrize...", { orderID, customerID });
    const createResponse = await createOrderAndPrize(shop, {
      id: orderID,
      orderNumber: payload.order_number,
      customerID,
      spentAmount: payload.subtotal_price,
      gameToken: payload.checkout_token,
      hmac: hmac,
    });
    log(ctx, "createOrderAndPrize responded", { status: createResponse.status });

    const createResult = await createResponse.json();
    log(ctx, "createOrderAndPrize parsed result", {
      error: createResult.error,
      errorType: typeof createResult.error,
      hasData: !!createResult.data,
      status: createResponse.status,
      data: createResult.data,
    });

    if (createResult.error && createResponse.status !== 422) {
      error(ctx, "createOrderAndPrize hard error", createResult.error);
      throw new Error(createResult.error);
    }

    if (createResult.error && createResponse.status === 422) {
      log(ctx, "createOrderAndPrize 422 (insufficient credit)", createResult.error);
      return prepareSuccessResponse(null, createResult.error);
    }

    if (!createResult.data) {
      log(ctx, "No active campaign", { shop, message: createResult.message });
      return prepareSuccessResponse(null, createResult.message ?? "No active campaign");
    }

    const { alreadyExisted, usageChargeId: existingChargeId, remainingCredit } = createResult.data;
    log(ctx, "Destructured createResult.data", { alreadyExisted, existingChargeId, remainingCredit });

    // Order was already created on a prior delivery, AND the charge already went through
    if (alreadyExisted && existingChargeId) {
      log(ctx, "Skipped: order and usage charge already processed", { shop, orderId: payload.admin_graphql_api_id });
      return prepareSuccessResponse(createResult.data, "Already Fully Processed");
    }

    if (remainingCredit >= 1) {
      const errors: string[] = [];

      // Only send the email on first creation — don't re-send on a retry
      if (!alreadyExisted && payload.contact_email) {
        log(ctx, "Sending gamification email...", { to: payload.contact_email });
        try {
          const [shopResponse] = await resolveAll([getShopDetails(admin!)]);
          log(ctx, "getShopDetails result", { error: shopResponse.error, hasData: !!shopResponse.data });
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
          log(ctx, "Email queued successfully");
        } catch (err: any) {
          log(ctx, "Email queueing threw", { err: String(err), errType: typeof err });
          errors.push(
            `Sending Email to ${payload.contact_email} failed: ${err.message}`,
          );
        }
      } else {
        log(ctx, "Skipping email", { alreadyExisted, hasContactEmail: !!payload.contact_email });
      }

      try {
        log(ctx, "Calling appUsageRecordCreate...", {
          lineItemId: usageLineItem.id,
          currencyCode: usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
        });
        log(ctx, "total_price_set raw", { total_price_set: payload.total_price_set });
        const [recordCreateResponse] = await resolveAll([
          appUsageRecordCreate(
            admin!,
            {
              id: usageLineItem.id,
              currencyCode:
                usageLineItem.plan.pricingDetails.cappedAmount.currencyCode,
            },
            {
              shopMoney: {
                amount: payload.total_price_set.shop_money.amount,
                currencyCode: payload.total_price_set.shop_money.currency_code,
              },
              presentmentMoney: {
                amount: payload.total_price_set.presentment_money.amount,
                currencyCode: payload.total_price_set.presentment_money.currency_code,
              },
            },
            `[Order #${payload.order_number}] Credit order fee - 1.9% of ${payload.total_price_set.shop_money.amount} ${payload.total_price_set.shop_money.currency_code}`,
          ),
        ]);
        log(ctx, "appUsageRecordCreate result", {
          error: recordCreateResponse.error,
          errorType: typeof recordCreateResponse.error,
          hasData: !!recordCreateResponse.data,
          data: recordCreateResponse.data,
        });

        if (recordCreateResponse.error) {
          errors.push(
            `App Usage charge for Order #${payload.order_number} failed: ${recordCreateResponse.error}`,
          );
        } else {
          usageRecord = { id: recordCreateResponse.data };
          log(ctx, "Persisting usageChargeId...", { orderID, usageChargeId: recordCreateResponse.data });
          try {
            await db.orderAndPrize.update({
              where: { id: BigInt(orderID) },
              data: { usageChargeId: recordCreateResponse.data },
            });
            log(ctx, "usageChargeId persisted successfully");
          } catch (persistErr: any) {
            error(
              ctx,
              `CRITICAL: usage charge ${recordCreateResponse.data} succeeded for Order #${payload.order_number} but failed to persist — retry may double-charge`,
              { persistErr: String(persistErr), persistErrType: typeof persistErr },
            );
          }
        }
      } catch (err: any) {
        log(ctx, "appUsageRecordCreate threw", { err: String(err), errString: String(err), errType: typeof err, message: err?.message });
        errors.push(
          `App Usage Charge for Order #${payload.order_number} failed: ${err?.message}`,
        );
      }

      log(ctx, "Errors collected before final check", { errors, count: errors.length });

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

    log(ctx, "remainingCredit < 1, no work to do", { remainingCredit });
    return prepareSuccessResponse(
      null,
      "Order Creationg Webhook Processed Successfully",
    );
  } catch (err) {
    console.error("RAW ERR:", err, typeof err, err instanceof Error ? err.stack : "not an Error instance");
    error(ctx, "Failed To Process Order Creation Webhook", {
      err: String(err),
      errType: typeof err,
      isErrorInstance: err instanceof Error,
      message: err instanceof Error ? err.message : undefined,
      stack: err instanceof Error ? err.stack : undefined,
      statusFallback: `${err} ${500} ${getStatusText(500)}`,
    });
    return prepareFailedResponse(err, "Failed to Create Order And Prize");
  }
};