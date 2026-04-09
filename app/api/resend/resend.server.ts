import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { Resend } from "resend";
import { generateGamificationLinkEmail } from "./templates/gamification-campaign-link";
import { SupportFormType } from "app/definitions/types";
import { HttpError } from "app/utils/error";
import { generateSupportRequestEmail } from "./templates/support-form";
import { generateDiscountCodeEmail } from "./templates/discount-code";
import { generateCustomPrizeEmail } from "./templates/custom-prize";

interface EmailData {
  to: string;
  subject: string;
  html: string;
  replyTo?: string | string[];
}

const resend = new Resend(process.env.RESEND_API_KEY);

const sendEmail = async ({ to, subject, replyTo, html }: EmailData) => {
  try {
    const msg = {
      to,
      from: "ShopXR Team <noreply@shopxr.org>",
      subject: subject,
      html: html,
      replyTo,
    };
    const data = await resend.emails.send(msg);
    return prepareSuccessResponse(null, "Email Sent Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Email", 400);
  }
};

const sendGamificationCampaignLink = async ({
  link,
  name,
  email,
}: {
  link: string;
  name: string;
  email: string;
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: email,
        subject: "You’ve Earned Game Credits – Play & Win Now!",
        html: generateGamificationLinkEmail(link, name),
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

const sendSupportRequest = async (
  supportRequestData: SupportFormType & { shop: string },
) => {
  const { firstName, lastName, email, phone, message, shop } =
    supportRequestData;
  try {
    if (!firstName || !lastName || !email || !phone || !message || !shop) {
      throw new HttpError("Missing Required Fields", 400);
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new HttpError("Invalid Email Format", 400);
    }

    const response = await sendEmail({
      subject: `ShopXR Support Request`,
      to: "info@shopxr.org",
      replyTo: email,
      html: generateSupportRequestEmail(supportRequestData),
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

const sendDiscountCode = async ({
  recipent,
  prize,
}: {
  recipent: {
    name: string;
    email: string;
  };
  prize: {
    discountCode: string;
    message?: string;
  }
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipent.email,
        subject: "You’ve Unlocked a Special Discount!",
        html: generateDiscountCodeEmail(prize, recipent.name),
      }),
    ]);
    if (response.error) throw new Error(response.error);
    return prepareSuccessResponse(null, "Discount Code Sent successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Discount Code");
  }
};

const sendCustomPrizeMessage = async ({
  recipent,
  prize,
}: {
  recipent: {
    name: string;
    email: string;
  };
  prize: {
    name: string;
    image?: string;
    message?: string;
  };
}) => {
  try {
    const [response] = await resolveAll([
      sendEmail({
        to: recipent.email,
        subject: "You’ve Unlocked a Grand Prize!",
        html: generateCustomPrizeEmail(prize, recipent.name),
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
  sendEmail,
  sendGamificationCampaignLink,
  sendSupportRequest,
  sendDiscountCode,
  sendCustomPrizeMessage,
};
