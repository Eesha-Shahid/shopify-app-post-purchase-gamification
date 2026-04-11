import { IPrize, PrizeSnapshot } from "app/definitions/types";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { HttpError } from "app/utils/error";
import db from "app/db.server";
import { SET_ORDER_NOTE } from "app/api/shopify/mutation";
import { getOrderByID } from "./order.server";

const updateOrderNote = async (
  context: { shop: string; accessToken: string },
  orderID: number,
  note: string,
) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: SET_ORDER_NOTE,
          variables: {
            orderId: `gid://shopify/Order/${orderID}`,
            note: note,
          },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to set order Note on Shopify");
    }

    const { order, userErrors } = body.data.orderUpdate;

    if (userErrors.length > 0) {
      throw new HttpError(
        userErrors
          .map(
            (e: { field: string; message: string }) =>
              `${e.field}: ${e.message}`,
          )
          .join(", "),
      );
    }

    return prepareSuccessResponse(order, "Order Note Updated Successfully");
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Update Order Note");
  }
};

const getOrderAndPrizeByID = async (
  shop: string,
  orderID: number,
): Promise<Response> => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);
    const data = await db.orderAndPrize.findUnique({
      where: { id: orderID, shop: shop },
      include: { campaign: true, prizes: { include: { prize: true } } },
    });
    if (!data) throw new HttpError("Order And Prize Not Found", 404);

    const response = {
      ...data,
      id: Number(data.id),
      orderNumber: Number(data.orderNumber),
      customerID: Number(data.customerID),
      gameType: data.campaign?.gameType,
      prizes: data.prizes.map(
        (prize: Partial<IPrize> & { orderAndPrizeID: bigint }) => ({
          ...prize,
          orderAndPrizeID: Number(prize.orderAndPrizeID),
          products: (
            (prize as unknown as { products: bigint[] }).products ?? []
          ).map((productID: bigint) => Number(productID)),
        }),
      ),
    };

    return prepareSuccessResponse(
      response,
      "Order And Prizes Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Order And Prizes");
  }
};

const addPrizeNoteToOrder = async (
  context: {
    shop: string;
    accessToken: string;
  },
  orderID: number,
): Promise<Response> => {
  try {
    if (!context.shop) throw new HttpError("Unauthorized Access", 401);
    const [orderAndPrize] = await resolveAll([
      getOrderAndPrizeByID(context.shop, orderID),
    ]);
    if (orderAndPrize.error) throw new Error(orderAndPrize.error);

    const prizes = orderAndPrize.data.prizes
      .filter((item: { prize: IPrize }) => item.prize?.type === 3)
      .map(
        (item: { prize: IPrize; prizeSnapshot?: PrizeSnapshot }) =>
          item.prizeSnapshot?.name ?? item.prize.name,
      );

    // 1) Aggregate counts by prize name
    const counts = new Map<string, number>();
    for (const prize of prizes) {
      const key = prize.trim();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (counts.size === 0)
      return prepareSuccessResponse(
        null,
        "Prize Note Added To Order Successfully",
      );

    // 2) Build lines
    const lines: string[] = [];
    for (const [name, count] of counts.entries()) {
      let formatted: string;
      if (count === 1) {
        formatted = name;
      } else {
        formatted = `${name} (${count})`;
      }
      lines.push(`- ${formatted}`);
    }

    // 3) Combine into a block
    const header = "Post-purchase game prizes:";
    const prizeBlock = header + "\n" + lines.join("\n");

    // Get existing note
    const order = await getOrderByID(context, orderID);
    if (!order) throw new Error("Order Not Found");
    let newNote = order.note ?? "";

    const headerIndex = newNote.indexOf(header);
    if (headerIndex !== -1) {
      const beforeHeader = newNote.substring(0, headerIndex);
      newNote = beforeHeader.trim() + "\n\n" + prizeBlock;
    } else {
      newNote = newNote.trim()
        ? newNote.trim() + "\n\n" + prizeBlock
        : prizeBlock;
    }

    const [updateNoteResponse] = await resolveAll([
      updateOrderNote(context, orderID, newNote),
    ]);
    if (updateNoteResponse.error) throw new Error(updateNoteResponse.error);
    return prepareSuccessResponse(
      updateNoteResponse.data,
      "Prize Note Added To Order Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Add Prize Note To Order");
  }
};

export {
  addPrizeNoteToOrder
}
