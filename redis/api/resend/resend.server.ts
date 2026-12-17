import "dotenv/config";
import { Resend } from "resend";
import { HttpError } from "app/utils/error";
import { generateCustomPrizeEmail } from "./templates/custom-prize";
import { generateDiscountCodeEmail } from "./templates/discount-code";
import { generateSupportRequestEmail } from "./templates/support-request";
import { generateGamificationLinkEmail } from "./templates/gamification-campaign-link";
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
import { DEFAULT_LANGUAGE, translate } from "app/utils/i18n.server";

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

// `language` is the shop's customer language (Settings > Language); English if not given.
const sendGamificationCampaignLink = async ({
  recipient,
  sender,
  link,
  language = DEFAULT_LANGUAGE,
}: {
  recipient: Recipient;
  sender: Sender
  link: string;
  language?: string;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        from: sender.name,
        subject: translate(language, "campaignLink.subject"),
        html: generateGamificationLinkEmail(link, recipient.name, sender.name, language),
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
  language = DEFAULT_LANGUAGE,
}: {
  recipient: Recipient;
  sender: Sender;
  prize: DiscountCodePrize;
  language?: string;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        from: sender.name,
        subject: translate(language, "discountCode.subject"),
        html: generateDiscountCodeEmail(prize, recipient.name, language),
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
  language = DEFAULT_LANGUAGE,
}: {
  recipient: Recipient;
  sender: Sender;
  prize: CustomPrize;
  language?: string;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipient.email,
        from: sender.name,
        subject: translate(language, "customPrize.subject"),
        html: generateCustomPrizeEmail(prize, recipient.name, language),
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

export {
  sendGamificationCampaignLink,
  sendDiscountCode,
  sendSupportRequest,
  sendCustomPrizeMessage,
};
