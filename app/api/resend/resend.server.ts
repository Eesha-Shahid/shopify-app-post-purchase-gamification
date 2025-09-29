import { prepareFailedResponse, prepareSuccessResponse, resolveAll } from 'app/utils';
import { Resend } from 'resend';

interface EmailData {
  to: string;
  subject: string;
  html: string;
}

const resend = new Resend(process.env.RESEND_API_KEY);

const sendEmail = async ({ to, subject, html }: EmailData) => {
  try {
    const msg = {
      to,
      from: "ShopXR Team <noreply@shopxr.org>",
      subject: subject,
      html: html
    }
    const data = await resend.emails.send(msg)
    return prepareSuccessResponse(null, "Email Sent Successfully")
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Email", 400)
  }
}

const generateGamificationLinkEmail = (link: string, name: string) => {
  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.5;">
      <h2 style="color: #000;">🎉 You’ve Got Game Credits!</h2>
      <p>Hi ${name}</p>
      <p>We’re excited to let you know that your order has earned you credits to play our exclusive gamification campaign.</p>
      <p>
        <a href="${link}" target="_blank" 
          style="display: inline-block; background: #9dd3d4; color: #fff; 
                 padding: 10px 20px; border-radius: 5px; text-decoration: none; font-weight: bold;">
          Play Now
        </a>
      </p>
      <hr />
      <p style="font-size: 12px; color: #999;">
        Thanks for shopping with ShopXR!<br/>
        – The ShopXR Team
      </p>
    </div>
  `;
};

const sendGamificationCampaignLink = async({ link, name, email }: { link: string, name: string, email: string }) => {
  try {
    const [ response ] = await resolveAll([ 
        sendEmail({
        to: email,
        subject: "You’ve Earned Game Credits – Play & Win Now!",
        html: generateGamificationLinkEmail(link, name)
      }) 
    ])
    if (response.error) throw new Error(response.error)
    return prepareSuccessResponse(null, "Gamification Campaign Link Sent successfully")
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Send Gamification Campaign Link")
  }
}

export {
  sendEmail,
  sendGamificationCampaignLink
}