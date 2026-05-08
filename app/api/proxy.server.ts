import db from "app/db.server";
import { prepareFailedResponse, prepareSuccessResponse, buildGameLink } from "app/utils";
import { HttpError } from "app/utils/error";

const getCustomerGameData = async(shop: string, customerID: number) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    const ordersAndPrizes = await db.orderAndPrize.findMany({
      where: { 
        customerID: 9151208652976, //testing
      },
      orderBy: { createdAt: "desc" },
      include: { campaign: true }
    });
    console.log("Customer Orders and Prizes: ", ordersAndPrizes);
    const data = await db.orderAndPrize.findFirst({
      where: { 
        customerID: 9151208652976, //testing
        remainingCredit: { gt: 0 }
      },
      orderBy: { createdAt: "desc" },
      include: { campaign: true }
    });

    if (!data) {
      return prepareSuccessResponse(null, "No more credits left!")
    }

    console.log("Customer Campaign: ", data.campaign);

    return prepareSuccessResponse({
      credits: data.remainingCredit,
      enabled: data.campaign?.status !== 2 && data.campaign?.deletedAt === null,
      link: data.gameToken && data.hmac
        ? buildGameLink(shop, data.gameToken, data.hmac)
        : null
    }, "Customer Game Data Fetched Successfully");
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed To Fetch Customer Game Data")
  }
}

export { getCustomerGameData }