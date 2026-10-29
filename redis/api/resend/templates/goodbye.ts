export function generateGoodbyeEmail(name: string, shop: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Sorry to see you go, ${name}</h2>
      <p>We noticed ShopXR Gamification was uninstalled from ${shop}. If something didn't work the way you expected, or you have feedback for us, we'd genuinely like to hear it, just reply to this email.</p>
      <p>You're always welcome back.</p>
      <p>— The ShopXR Team</p>
    </div>
  `;
}