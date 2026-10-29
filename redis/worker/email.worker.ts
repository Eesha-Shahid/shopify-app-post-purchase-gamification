import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { redis } from "../client";
import { CustomPrize, DiscountCodePrize, EmailJobData } from "../types";
import {
  getOrderByID,
  sendCustomPrizeMessage,
  sendDiscountCode,
} from "../api";
import { sendGamificationCampaignLink, sendGoodbyeEmail, sendSupportRequest, sendWelcomeEmail } from "redis/api/resend/resend.server";
import { log } from "app/utils/logger";
import { QUEUE_SUFFIX } from "../queue-env";

const worker = new Worker<EmailJobData>(
  `emails${QUEUE_SUFFIX}`,
  async (job: Job<EmailJobData>) => {
    const start = Date.now();
    const data = job.data;

    let email: string | null = null;

    switch (data.type) {
      case "discount_code":
      case "custom_prize": {
        const { context, orderID, prize } = data;
        const orderResponse = await getOrderByID(context, orderID);
        if (!orderResponse) {
          return { skipped: true, reason: "Invalid Order ID" };
        }

        const { customerName, customerEmail } = orderResponse;
        if (!customerEmail) {
          return { skipped: true, reason: "Missing Customer Email" };
        }

        email = customerEmail;

        const recipient = { name: customerName, email: customerEmail };

        if (data.type === "discount_code") {
          await sendDiscountCode({
            recipient,
            sender: { name: context.name },
            prize: prize as DiscountCodePrize,
          });
        } else {
          await sendCustomPrizeMessage({
            recipient,
            sender: { name: context.name },
            prize: prize as CustomPrize,
          });
        }
        break;
      }

      case "gamification-link": {
        const { recipient, sender, link } = data;
        email = recipient.email;
        await sendGamificationCampaignLink({ recipient, sender, link });
        break;
      }

      case "support-request": {
        const { sender, phone, message, shop } = data;
        email = sender.email;
        await sendSupportRequest({ sender, phone, message, shop });
        break;
      }

      case "app-welcome": {
        const { recipient, shop } = data;
        email = recipient.email;
        await sendWelcomeEmail({ recipient, shop });
        break;
      }

      case "app-goodbye": {
        const { recipient, shop } = data;
        email = recipient.email;
        await sendGoodbyeEmail({ recipient, shop });
        break;
      }
    }

    return {
      duration: Date.now() - start,
      email,
    };
  },
  { connection: redis, concurrency: 5 },
);

worker.on("completed", (job) => {
  log("EMAIL", "completed", {
    jobId: job.id,
    jobName: job.name,
    email: job.returnvalue?.email ?? "unknown",
    duration: `${(job.returnvalue?.duration / 1000).toFixed(2)}s`
  });
});

worker.on("failed", (job, err) => {
  log("EMAIL", "failed", {
    jobId: job?.id ?? "unknown",
    jobName: job?.name,
    email: job?.returnvalue?.email ?? "unknown",
    attemptsMade: job?.attemptsMade,
    error: err.message
  });
});