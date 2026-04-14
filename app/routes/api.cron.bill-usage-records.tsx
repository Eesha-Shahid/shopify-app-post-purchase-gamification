import { LoaderFunctionArgs } from "react-router";
import prisma from "app/db.server";
import { unauthenticated } from "app/shopify.server";
import {
  authenticateCron,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { failedCronLog, startCronLog, successCronLog } from "app/utils/cron";
import { error } from "app/utils/logger";
import { billUsageRecords } from "app/api";

export const action = async ({ request }: LoaderFunctionArgs) => {
  const [authenticate] = await resolveAll([authenticateCron(request)]);
  if (authenticate.error) throw new Error(authenticate.error);
  
  const { year, month } = await request.json();
  const shops = await prisma.session.findMany({
    select: {
      id: true,
      shop: true,
      accessToken: true,
    },
  });
  
  const results = [];
  for (const shop of shops) {
    const ctx = `cron/bill-usage-records.ts:${shop.shop}`;
    const cronLog = await startCronLog(
      "BILL_USAGE_RECORDS",
      year,
      month,
      shop.shop,
    );
    try {
      const { admin } = await unauthenticated.admin(shop.shop);
      const [ billedRecords ] = await resolveAll([
        billUsageRecords(admin, shop.shop)
      ])
      if (billedRecords.error) {
        await failedCronLog(cronLog.id, billedRecords.error);
        results.push({ shop: shop.shop, success: false, error: billedRecords.error });
        error(ctx, billedRecords.error, "Failed to Bill App Usage Records");
        continue;
      }
      await successCronLog(cronLog.id, "Usage records billed successfully");
      results.push({ shop: shop.shop, success: true });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      await failedCronLog(cronLog.id, errMsg);
      results.push({ shop: shop.shop, success: false, error: errMsg });
    }
  }
  return prepareSuccessResponse(
    results,
    "Shop Usage Records Billed Successfully",
  );
};
