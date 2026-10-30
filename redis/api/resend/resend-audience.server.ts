import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
interface AudienceContact {
  email: string;
  firstName?: string;
  lastName?: string;
}

async function sendResendEvent(
  eventName: string,
  contact: { email: string; shop?: string; firstName?: string },
) {
  await resend.events.send({
    event: eventName,
    email: contact.email,
    payload: {
      shop: contact.shop,
      firstName: contact.firstName,
    },
  });
}

async function addContactToAudience(
  audienceId: string,
  contact: AudienceContact,
): Promise<void> {
  try {
    await resend.contacts.create({
      audienceId,
      email: contact.email,
      firstName: contact.firstName,
      lastName: contact.lastName,
      unsubscribed: false,
    });
  } catch (err) {
    console.error(
      `[resend] Failed to add ${contact.email} to audience ${audienceId}:`,
      err,
    );
    // non-fatal — never block install/uninstall flow on this
  }
}

export { addContactToAudience, sendResendEvent };
export type { AudienceContact };