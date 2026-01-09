import db from "app/db.server";
import { prepareFailedResponse, prepareSuccessResponse } from "app/utils";

const getCustomerGameData = async(customerID: number) => {
  try {
    const data = await db.orderAndPrize.findFirst({
      where: { 
        customerID: customerID,
        remainingCredit: { gt: 0 }
      },
      orderBy: { createdAt: "desc" },
    });

    if (!data) {
      return prepareSuccessResponse(null, "No more credits left!")
    }

    return prepareSuccessResponse({
      credits: data.remainingCredit,
      link: `${process.env.VITE_APP_URL}/?token=${data.gameToken}&hmac=${data.hmac}`,
    }, "Customer Game Data Fetched Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed To Fetch Customer Game Data")
  }
}

export { getCustomerGameData }