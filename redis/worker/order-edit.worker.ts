import { Worker } from "bullmq";
import { unauthenticated } from "app/shopify.server";
import prisma from "app/db.server";
import { error, log } from "app/utils/logger";
import { getOrderAndPrizeByID } from "app/api";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { redis } from "redis/client";
import { QUEUE_SUFFIX } from "redis/queue-env";

interface OrderEditJobData {
  shop: string;
  orderID: string;
  editID: string;
  appID?: string;
  addedLineItemIDs: string[];
}

interface OrderLineItemMoney {
  amount: string;
}

interface OrderLineItemCustomAttribute {
  key: string;
  value: string;
}

interface OrderLineItemNode {
  id: string;
  title: string;
  variantTitle: string | null;
  product: { id: string } | null;
  variant: { id: string } | null;
  originalTotalSet: { shopMoney: OrderLineItemMoney };
  customAttributes: OrderLineItemCustomAttribute[];
}

interface GetOrderLineItemsResponse {
  data?: {
    order?: {
      id: string;
      lineItems?: {
        edges: Array<{ node: OrderLineItemNode }>;
      };
    } | null;
  };
}

const UPSELL_LINE_ITEM_MARKER = "_upsellcom_analytics";

async function getOrderLineItemsByID(
  admin: AdminApiContext,
  orderGID: string,
): Promise<OrderLineItemNode[]> {
  const response = await admin.graphql(
    `#graphql
    query GetOrderLineItems($id: ID!) {
      order(id: $id) {
        id
        lineItems(first: 250) {
          edges {
            node {
              id
              title
              variantTitle
              product { id }
              variant { id }
              originalTotalSet { shopMoney { amount } }
              customAttributes { key value }
            }
          }
        }
      }
    }`,
    { variables: { id: orderGID } },
  );
  const body: GetOrderLineItemsResponse = await response.json();
  return body.data?.order?.lineItems?.edges?.map((e) => e.node) ?? [];
}

export const orderEditWorker = new Worker<OrderEditJobData>(
  `order-edit${QUEUE_SUFFIX}`,
  async (job) => {
    const ctx = "worker/order-edit.worker.ts";
    const { shop, orderID, editID, appID, addedLineItemIDs } = job.data;

    log(ctx, "Processing order edit job", { shop, orderID, editID, appID });

    const { admin } = await unauthenticated.admin(shop);

    const orderGID = `gid://shopify/Order/${orderID}`;
    const allLineItems = await getOrderLineItemsByID(admin, orderGID);

    if (allLineItems.length === 0) {
      error(ctx, "Order not found or has no line items via GraphQL", {
        shop,
        orderID,
        editID,
      });
      return { error: "order_not_found" };
    }

    // Gate on the order as a whole: has Upsell.com touched this order at all?
    // Subscription-type upsell additions don't carry the marker themselves
    // (confirmed via live testing), so we can't require it on the *added*
    // item. Instead we require it to exist SOMEWHERE on the order, as proof
    // this checkout went through Upsell.com, and then trust every item this
    // edit adds.
    const hasUpsellcomActivity = allLineItems.some((item) =>
      item.customAttributes?.some(
        (attr) => attr.key === UPSELL_LINE_ITEM_MARKER,
      ),
    );

    if (!hasUpsellcomActivity) {
      log(ctx, "Order has no Upsell.com-marked line items, skipping edit", {
        shop,
        orderID,
        editID,
      });
      return { skipped: true, reason: "no_upsellcom_activity_on_order" };
    }

    const addedGIDs = new Set(
      addedLineItemIDs.map((id) => `gid://shopify/LineItem/${id}`),
    );
    const addedItems = allLineItems.filter((item) => addedGIDs.has(item.id));

    if (addedItems.length === 0) {
      log(ctx, "Added line item IDs not found on order, skipping", {
        shop,
        orderID,
        editID,
        addedLineItemIDs,
      });
      return { skipped: true };
    }

    // Every item added by an edit on an Upsell.com-active order counts toward
    // credit. (Previously filtered addedItems down to only those carrying
    // UPSELL_LINE_ITEM_MARKER themselves — dropped because subscription-type
    // additions don't get the marker on the added item, only elsewhere on
    // the order.)
    const upsellItems = addedItems;

    const addedAmount = upsellItems.reduce(
      (sum, i) => sum + Number(i.originalTotalSet?.shopMoney?.amount ?? 0),
      0,
    );

    log(ctx, "Found upsell line items for this edit", {
      shop,
      orderID,
      editID,
      addedAmount,
      items: upsellItems.map((i) => ({
        lineItemID: i.id,
        productID: i.product?.id,
        variantID: i.variant?.id,
        amount: Number(i.originalTotalSet?.shopMoney?.amount ?? 0),
      })),
    });

    const orderAndPrizeResponse = await getOrderAndPrizeByID(
      shop,
      Number(orderID),
    );
    const orderAndPrizeResult = await orderAndPrizeResponse.json();

    if (orderAndPrizeResult.error) {
      if (orderAndPrizeResponse.status === 404) {
        error(
          ctx,
          "No existing OrderAndPrize record found, cannot apply credit",
          { shop, orderID },
        );
        return { error: "no_order_and_prize_record" };
      } else {
        error(ctx, orderAndPrizeResult.error);
        throw new Error(orderAndPrizeResult.error);
      }
    }

    if (!orderAndPrizeResult.data) {
      error(ctx, "OrderAndPrize response missing data", { shop, orderID });
      return { error: "no_order_and_prize_record" };
    }

    // TODO: scoping is deliberately disabled for now. Once ready, filter `upsellItems`
    // through the campaign's scopeType/scopedResources before computing `addedAmount`
    // above, the same way order creation does via
    // getScopedLineItems/calculateScopedSpentAmount.
    //
    // const newlyScopedItems = getScopedLineItems(upsellItemsForScoping, campaign.scopeType, campaign.scopedResources);
    // const addedAmount = calculateScopedSpentAmount(newlyScopedItems);

    const {
      id: orderAndPrizeID,
      campaign,
      originalCredit,
      creditUsage,
      remainingCredit,
    } = orderAndPrizeResult.data;

    const additionalCredit = Math.floor(addedAmount / campaign.creditPerAmount);

    if (additionalCredit <= 0) {
      log(ctx, "Added amount too small to earn any additional credit", {
        shop,
        orderID,
        editID,
        addedAmount,
        creditPerAmount: campaign.creditPerAmount,
      });
      return { skipped: true, reason: "below_credit_threshold" };
    }

    const updatedOriginalCredit = originalCredit + additionalCredit;
    const updatedRemainingCredit = Math.max(
      updatedOriginalCredit - creditUsage,
      0,
    );

    log(ctx, "Recomputed credit after upsell edit", {
      shop,
      orderID,
      editID,
      addedAmount,
      additionalCredit,
      previousOriginalCredit: originalCredit,
      updatedOriginalCredit,
      previousRemainingCredit: remainingCredit,
      updatedRemainingCredit,
    });

    await prisma.orderAndPrize.update({
      where: { id: orderAndPrizeID },
      data: {
        originalCredit: updatedOriginalCredit,
        remainingCredit: updatedRemainingCredit,
      },
    });

    log(ctx, "Order credit updated after upsell edit", {
      shop,
      orderID,
      editID,
      updatedRemainingCredit,
    });

    return { updatedOriginalCredit, updatedRemainingCredit };
  },
  { connection: redis, concurrency: 5 },
);
