import { redirect } from "@remix-run/node";
import { IOrder } from "app/definitions/types";
import {
  resolveAll,
  prepareSuccessResponse,
  prepareFailedResponse,
} from "app/utils";
import { HttpError } from "app/utils/error";
import { authenticate } from "./shopify.server";
import { GET_ORDER } from "./shopify/query";

const getOrderByID = async (request: Request, orderID: number) => {
  try {
    const { admin } = await authenticate.admin(request);

    if (!admin) {
      return redirect("/app/auth");
    }

    if (!orderID) throw new HttpError("Missing Order ID", 400);

    const [response] = await resolveAll([admin.graphql(GET_ORDER(orderID))]);
    const { order } = response.data;

    const data = {
      id: order.id,
      orderNumber: Number(order.name.replace(/^#/, "")),
      amountSpent: order.totalPriceSet.presentmentMoney.amount,
      customerName: order.customer.displayName,
    } as IOrder;

    return prepareSuccessResponse(data, "Fetched Order Successfully");
  } catch (error: any) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetch Order");
  }
};

export { getOrderByID };
