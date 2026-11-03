export function generateWelcomeEmail(name: string, shop: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Welcome to ShopXR Gamification</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f4f5f7; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f5f7; padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px; background-color:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 1px 3px rgba(0,0,0,0.06);">

            <!-- Header with gradient -->
            <tr>
              <td style="background:linear-gradient(135deg,#1a1a2e 0%,#4c1d95 100%); padding:40px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:18px; font-weight:700; color:#ffffff; letter-spacing:-0.02em; padding-bottom:20px;">
                      Shop<span style="color:#c4b5fd;">XR</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size:24px; font-weight:700; color:#ffffff; line-height:1.3;">
                      Welcome aboard, ${name}! 🎉
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:36px 32px 24px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:15px; line-height:1.6; color:#4b5563; padding-bottom:16px;">
                      Thanks for installing <strong style="color:#111827;">ShopXR Post Purchase Gamification</strong> on
                      <strong style="color:#111827;">${shop}</strong>. We're excited to help you turn post-purchase moments into engaging experiences that keep customers coming back.
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size:15px; line-height:1.6; color:#4b5563; padding-bottom:28px;">
                      Here's a quick start to get the most out of it:
                    </td>
                  </tr>

                  <!-- Checklist -->
                  <tr>
                    <td style="padding-bottom:28px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="padding-bottom:14px;" valign="top">
                            <table role="presentation" cellpadding="0" cellspacing="0">
                              <tr>
                                <td width="28" valign="top" style="font-size:15px;">✅</td>
                                <td style="font-size:14px; line-height:1.5; color:#374151;">Set up your first gamification campaign in minutes</td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding-bottom:14px;" valign="top">
                            <table role="presentation" cellpadding="0" cellspacing="0">
                              <tr>
                                <td width="28" valign="top" style="font-size:15px;">✅</td>
                                <td style="font-size:14px; line-height:1.5; color:#374151;">Choose rewards and credit rules that fit your store</td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td valign="top">
                            <table role="presentation" cellpadding="0" cellspacing="0">
                              <tr>
                                <td width="28" valign="top" style="font-size:15px;">✅</td>
                                <td style="font-size:14px; line-height:1.5; color:#374151;">Watch customers come back to redeem their prizes</td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- CTA -->
                  <tr>
                    <td style="padding-bottom:8px;">
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="border-radius:8px; background-color:#1a1a2e;">
                            <a href="https://${shop}/admin/apps" style="display:inline-block; padding:13px 28px; font-size:14px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:8px;">
                              Go to your dashboard →
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Divider -->
            <tr>
              <td style="padding:8px 32px;">
                <div style="border-top:1px solid #e5e7eb;"></div>
              </td>
            </tr>

            <!-- Footer note -->
            <tr>
              <td style="padding:20px 32px 32px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:14px; line-height:1.6; color:#6b7280;">
                      Need a hand getting started? Just reply to this email, we're happy to help.
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size:14px; color:#9ca3af; padding-top:16px;">
                      — The ShopXR Team
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <!-- Legal footer -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px; padding-top:20px;">
            <tr>
              <td align="center" style="font-size:12px; color:#9ca3af; line-height:1.5;">
                ShopXR &middot; You're receiving this because ShopXR Gamification was just installed on your store.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `;
}