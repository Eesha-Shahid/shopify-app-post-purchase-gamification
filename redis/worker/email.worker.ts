import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { CustomPrize, DiscountCodePrize, EmailJobData } from "../types";
import {
  getOrderByIDCached,
  sendCustomPrizeMessage,
  sendDiscountCode,
} from "../api";
import { sendGamificationCampaignLink, sendSupportRequest } from "redis/api/resend/resend.server";

const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

const worker = new Worker<EmailJobData>(
  "emails",
  async (job: Job<EmailJobData>) => {
    const data = job.data;

    switch (data.type) {
      case "discount_code":
      case "custom_prize": {
        const { context, orderID, prize } = data;
        const orderResponse = await getOrderByIDCached(context, orderID);
        if (!orderResponse) return { skipped: true, reason: "Invalid Order ID" };

        const { customerName, customerEmail } = orderResponse;
        if (!customerEmail)
          return { skipped: true, reason: "Missing Customer Email" };

        const recipient = { name: customerName, email: customerEmail };
        if (data.type === "discount_code") {
          await sendDiscountCode({ recipient, prize: prize as DiscountCodePrize });
        } else {
          await sendCustomPrizeMessage({ recipient, prize: prize as CustomPrize });
        }
        break;
      }
      case "gamification-link": {
        const { recipient, link } = data;
        await sendGamificationCampaignLink({ recipient, link });
        break;
      }
      case "support-request" : {
        const { sender, phone, message, shop } = data;
        await sendSupportRequest({ sender, phone, message, shop })
        break;
      }
    }
  },
  { connection, concurrency: 5 },
);

worker.on("completed", (job) => {
  console.log(`Email job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.error(`Email job ${job?.id} failed:`, err);
});
