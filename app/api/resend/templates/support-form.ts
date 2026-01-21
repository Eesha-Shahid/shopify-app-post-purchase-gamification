import { SupportFormType } from "app/definitions/types";

export const generateSupportRequestEmail = ({
  firstName,
  lastName,
  email,
  phone,
  message,
  shop
}: SupportFormType & { shop: string }) => {
  const html = `
   <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
          <title>New Support Request</title>
          <style>
            .info-box {
              background-color: #e8eeee;
              border: 1px solid #dce9e9;
              border-radius: 8px;
              padding: 20px;
              margin: 30px 0;
              box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
            }
            .info-box h3 {
              margin-top: 0;
              margin-bottom: 16px;
              color: #0b3c4b;
              font-size: 18px;
              border-bottom: 1px solid #d0eaf1;
              padding-bottom: 6px;
            }
            .info-row {
              display: flex;
              margin-bottom: 10px;
              line-height: 1.5;
            }
            .label {
              font-weight: 600;
              min-width: 90px;
              color: #333;
            }
            .value {
              color: #444;
              word-break: break-word;
            }
            a.value {
              color: #0077aa;
              text-decoration: none;
            }
            a.value:hover {
              text-decoration: underline;
            }
          </style>
        </head>
        <body>
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>🛍️ New Support Request from ${firstName} ${lastName}</h2>

            <div class="info-box">
              <h3>📄 Request Details</h3>
              <div class="info-row">
                <span class="label">Shop:</span>
                <a class="value" href="${shop}" target="_blank">${shop}</a>
              </div>
              <div class="info-row">
                <span class="label">Email:</span>
                <span class="value">${email}</span>
              </div>
              <div class="info-row">
                <span class="label">Phone:</span>
                <span class="value">${phone}</span>
              </div>
              <div class="info-row">
                <span class="label">Message:</span>
                <span class="value">${message}</span>
              </div>
            </div>

            <div style="margin-top: 20px; padding: 15px; background-color: #e8f4f8; border-radius: 5px;">
              <p style="margin: 0; font-size: 14px; color: #666;">
                This request was submitted through the ShopXR Support form on ${new Date().toLocaleDateString()}.
              </p>
            </div>
          </div>
        </body>
      </html>
  `;

  const text = `
      New Support Request
      Name: ${firstName} ${lastName}
      Email: ${email}
      Phone: ${phone}
      Website: ${shop}

      Request Details:
      ${message}

      This request was submitted through the ShopXR Support form on ${new Date().toLocaleDateString()}.
    `.trim();

  return { html, text };
};
