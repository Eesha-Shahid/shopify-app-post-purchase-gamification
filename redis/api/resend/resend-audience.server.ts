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

// Removes a contact from a Resend segment. Segment membership only ever
// gets ADDED by the automations themselves (their "Add to Segment" step) —
// there's no automation-side step for removal, so a shop that reinstalls
// would otherwise stay in the churn segment forever (and vice versa on
// uninstall). Call this alongside sendResendEvent to clear the *other*
// segment whenever one fires.
async function removeContactFromSegment(
  segmentId: string,
  email: string,
): Promise<void> {
  try {
    await resend.contacts.segments.remove({ email, segmentId });
  } catch (err) {
    console.error(
      `[resend] Failed to remove ${email} from segment ${segmentId}:`,
      err,
    );
    // non-fatal — never block install/uninstall flow on this
  }
}

// Sets a custom contact property used by Condition steps inside the
// Resend automations, so each automation can check "is this contact still
// in the state this sequence is for?" before sending the next email —
// Resend doesn't auto-stop an in-progress automation run just because
// segment membership changed, so this property is what the automation's
// own Condition steps branch on instead.
async function setContactLifecycleStatus(
  email: string,
  status: "installed" | "uninstalled",
): Promise<void> {
  const propertyKey =
    process.env.NODE_ENV === "production"
      ? "lifecycleStatus"
      : "stagingLifecycleStatus";
  try {
    await resend.contacts.update({
      email,
      properties: { [propertyKey]: status },
    });
  } catch (err) {
    console.error(
      `[resend] Failed to set ${propertyKey}=${status} for ${email}:`,
      err,
    );
    // non-fatal — never block install/uninstall flow on this
  }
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

export {
  addContactToAudience,
  removeContactFromSegment,
  setContactLifecycleStatus,
  sendResendEvent,
};
export type { AudienceContact };
