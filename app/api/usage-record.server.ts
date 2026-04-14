import { UsageRecordStatus } from "app/constants/enums";
import db from "app/db.server";
import { IOrder, IUsageRecord } from "app/definitions/types";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { HttpError } from "app/utils/error";
import { appUsageRecordCreate, getOrderByID } from "app/api";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";

const createUsageRecord = async (usageRecord: Omit<IUsageRecord, "status">) => {
  try {
    if (!usageRecord.shop) throw new HttpError("Unauthorized Access", 401);
    if (
      !usageRecord.orderID ||
      !usageRecord.description ||
      !usageRecord.amount
    ) {
      throw new HttpError("Missing Usage Record Fields", 400);
    }
    const data = await db.usageRecord.create({
      data: {
        shop: usageRecord.shop,
        orderID: usageRecord.orderID,
        amount: usageRecord.amount,
        description: usageRecord.description,
      },
    });
    return prepareSuccessResponse(
      { ...data, orderID: Number(data.orderID) },
      "Usage Record Created Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create Usage Record");
  }
};

const updateUsageRecord = async (
  admin: AdminApiContext,
  usageRecord: Omit<IUsageRecord, "amount" | "description">,
) => {
  try {
    const { shop, orderID, status } = usageRecord;

    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!orderID) {
      throw new HttpError("Missing Order ID", 400);
    }

    const data = await db.usageRecord.findFirst({
      where: { orderID },
    });

    if (!data) throw new HttpError("Invalid Order ID", 400);

    const record = {
      ...data,
      orderID: Number(data.orderID),
    };

    // Can't update if already billed
    if (
      record.status === UsageRecordStatus.Billed &&
      status !== UsageRecordStatus.Billed
    ) {
      return prepareSuccessResponse(record, "Usage Record Already Billed");
    }

    // Can't bill a cancelled usage record
    if (
      record.status === UsageRecordStatus.Cancelled &&
      status === UsageRecordStatus.Billed
    ) {
      return prepareSuccessResponse(
        record,
        "Usage Record Already Cancelled, Bill Not Applied",
      );
    }

    const updateData: Partial<IUsageRecord> = { status };

    if (status === UsageRecordStatus.Pending) {
      const [response] = await resolveAll([
        getOrderByID(admin, Number(orderID)),
      ]);

      if (response.error) throw new Error(response.error);

      const { netAmount } = response.data as IOrder;

      const baseAmount = Number(netAmount);
      const fee = Math.round(baseAmount * 0.019 * 100) / 100;

      if (fee <= 0) {
        updateData.status = UsageRecordStatus.Cancelled;
      } else {
        updateData.amount = fee;
        updateData.description = record.description.replace(
          /(of\s+\$)[\d.,]+/,
          `$1${baseAmount.toFixed(2)}`,
        );
      }
    }

    const result = await db.usageRecord.update({
      where: { id: record.id },
      data: updateData,
    });

    return prepareSuccessResponse(
      { ...result, orderID: Number(result.orderID) },
      "Usage Record Updated Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Update Usage Record");
  }
};

const billUsageRecords = async (admin: AdminApiContext, shop: string) => {
  const result = await db.usageRecord.findMany({
    where: { shop, status: 0 },
  });

  const dueBills = result.map(item => ({
    ...item,
    orderID: Number(item.orderID)
  }))

  if (dueBills.length === 0)
    return prepareSuccessResponse(null, "No Pending Usage Records");

  const errors: string[] = [];
  let billed = 0;

  for (const record of dueBills) {
    try {
      const [recordCreateResponse] = await resolveAll([
        appUsageRecordCreate(admin, record.amount, record.description),
      ]);
      if (recordCreateResponse.error)
        throw new Error(recordCreateResponse.error);

      await db.usageRecord.update({
        where: { id: record.id },
        data: { status: 1 },
      });
      billed++;
    } catch (err) {
      errors.push(`Failed to bill record ${record.id}: ${err}`);
    }
  }

  if (errors.length > 0) {
    return prepareFailedResponse(
      errors,
      `Billed ${billed}/${dueBills.length} records — ${errors.length} failed`,
    );
  }

  return prepareSuccessResponse(
    null,
    `Billed ${billed} Usage Records Successfully`,
  );
};

export { createUsageRecord, updateUsageRecord, billUsageRecords };
