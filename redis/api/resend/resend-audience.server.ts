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

// Note: This function is not used anymore, but we keep it
// here for reference in case we want to add contacts to 
// Resend audiences in the future.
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