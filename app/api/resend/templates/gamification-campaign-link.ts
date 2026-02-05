export const generateGamificationLinkEmail = (link: string, name: string) => {
  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.5;">
      <h2 style="color: #000;">🎉 You’ve Got Game Credits!</h2>
      <p>Hi ${name}</p>
      <p>Thanks for shopping with ShopXR!</p>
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
        Game powered by ShopXR Post Purchase Gamification
      </p>
    </div>
  `;
};