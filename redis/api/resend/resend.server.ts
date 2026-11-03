import "dotenv/config";
import { Resend } from "resend";
import { HttpError } from "app/utils/error";
import { generateCustomPrizeEmail } from "./templates/custom-prize";
import { generateDiscountCodeEmail } from "./templates/discount-code";
import { generateSupportRequestEmail } from "./templates/support-request";
import { generateGamificationLinkEmail } from "./templates/gamification-campaign-link";
import { generateGoodbyeEmail } from "./templates/goodbye";
import { generateWelcomeEmail } from "./templates/welcome";
import {
  resolveAll,
  prepareFailedResponse,
  prepareSuccessResponse,
} from "app/utils";
import {
  EmailData,
  Recipient,
  CustomPrize,
  DiscountCodePrize,
  Sender,
} from "redis/types";

const resend = new Resend(process.env.RESEND_API_KEY);

const sendEmail = async ({ to, from, subject, replyTo, html }: EmailData) => {
  try {
    const msg = {
      to,
      from: `${from ?? "ShopXR Team"} <noreply@shopxr.org>`,
      subject: subject,
      html: html,
      replyTo,
    };
    await resend.emails.send(msg);
    return prepareSuccessResponse(null, "Email Sent Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Email", 400);
  }
};

const sendSupportRequest = async ({
  shop,
  sender,
  phone,
  message,
}: {
  shop: string;
  sender: Recipient;
  phone: string;
  message: string;
}) => {
  try {
    if (!sender.name || !sender.email || !phone || !message || !shop) {
      throw new HttpError("Missing Required Fields", 400);
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(sender.email)) {
      throw new HttpError("Invalid Email Format", 400);
    }

    await sendEmail({
      subject: `ShopXR Support Request`,
      to: "info@shopxr.org",
      replyTo: sender.email,
      html: generateSupportRequestEmail({
        sender,
        phone,
        message,
        shop,
      }),
    });
    return prepareSuccessResponse(
      null,
      "New Support Request sent successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Send New Support Request");
  }
};

const sendGamificationCampaignLink = async ({
  recipient,
  sender,
  link,
}: {
  recipient: Recipient;
  sender: Sender
  link: string;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        from: sender.name,
        subject: "You’ve Earned Game Credits – Play & Win Now!",
        html: generateGamificationLinkEmail(link, recipient.name, sender.name),
      }),
    ]);
    if (response.error) throw new Error(response.error);
    return prepareSuccessResponse(
      null,
      "Gamification Campaign Link Sent successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Send Gamification Campaign Link",
    );
  }
};

const sendDiscountCode = async ({
  recipient,
  sender,
  prize,
}: {
  recipient: Recipient;
  sender: Sender;
  prize: DiscountCodePrize;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        from: sender.name,
        subject: "You’ve Unlocked a Special Discount!",
        html: generateDiscountCodeEmail(prize, recipient.name),
      }),
    ]);
    if (response.error) throw new Error(response.error);
    return prepareSuccessResponse(null, "Discount Code Sent successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Discount Code");
  }
};

const sendCustomPrizeMessage = async ({
  recipient,
  sender,
  prize,
}: {
  recipient: Recipient;
  sender: Sender;
  prize: CustomPrize;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        from: sender.name,
        subject: "You’ve Unlocked a Special Prize!",
        html: generateCustomPrizeEmail(prize, recipient.name),
      }),
    ]);
    if (response.error) throw new Error(response.error);
    return prepareSuccessResponse(
      null,
      "Custom Prize Message Sent Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Custom Prize Message");
  }
};

const sendWelcomeEmail = async ({
  recipient,
  shop,
}: {
  recipient: Recipient;
  shop: string;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        subject: "Welcome to ShopXR Gamification!",
        html: generateWelcomeEmail(recipient.name, shop),
      }),
    ]);
    if (response.error) throw new Error(response.error);
    return prepareSuccessResponse(null, "Welcome Email Sent Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Welcome Email");
  }
};

const sendGoodbyeEmail = async ({
  recipient,
  shop,
}: {
  recipient: Recipient;
  shop: string;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        subject: "Sorry to see you go",
        html: generateGoodbyeEmail(recipient.name, shop),
      }),
    ]);
    if (response.error) throw new Error(response.error);
    return prepareSuccessResponse(null, "Goodbye Email Sent Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Goodbye Email");
  }
};

export {
  sendGamificationCampaignLink,
  sendDiscountCode,
  sendSupportRequest,
  sendCustomPrizeMessage,
  sendWelcomeEmail,
  sendGoodbyeEmail,
};
