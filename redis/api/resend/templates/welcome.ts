export function generateWelcomeEmail(name: string, shop: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Welcome aboard, ${name}!</h2>
      <p>Thanks for installing ShopXR Gamification on ${shop}. We're excited to help you turn post-purchase moments into engaging experiences for your customers.</p>
      <p>If you need any help getting started, just reply to this email, we're happy to help.</p>
      <p>— The ShopXR Team</p>
    </div>
  `;
}