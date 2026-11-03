export function generateGoodbyeEmail(name: string, shop: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>We're sorry to see you go</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f4f5f7; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f5f7; padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px; background-color:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 1px 3px rgba(0,0,0,0.06);">

            <!-- Header -->
            <tr>
              <td style="background-color:#1a1a2e; padding:28px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:18px; font-weight:700; color:#ffffff; letter-spacing:-0.02em;">
                      Shop<span style="color:#a78bfa;">XR</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:40px 32px 24px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:40px; line-height:1; padding-bottom:16px;">👋</td>
                  </tr>
                  <tr>
                    <td style="font-size:22px; font-weight:700; color:#111827; padding-bottom:12px; line-height:1.3;">
                      Sorry to see you go, ${name}
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size:15px; line-height:1.6; color:#4b5563; padding-bottom:16px;">
                      We noticed <strong style="color:#111827;">ShopXR Post Purchase Gamification</strong> was uninstalled from
                      <strong style="color:#111827;">${shop}</strong>. If something didn't work the way you expected, or you just have feedback for us, we'd genuinely like to hear it.
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size:15px; line-height:1.6; color:#4b5563; padding-bottom:28px;">
                      Just reply to this email, a real person reads every response.
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="border-radius:8px; background-color:#1a1a2e;">
                            <a href="mailto:noreply@shopxr.org" style="display:inline-block; padding:12px 24px; font-size:14px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:8px;">
                              Reply with feedback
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
                      You're always welcome back, your settings will be right where you left them.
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
                ShopXR &middot; This email was sent because ShopXR Gamification was uninstalled from your store.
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