export const generateDiscountCodeEmail = (
  prize: {
    discountCode: string;
    message?: string;
  },
  name: string,
) => {

  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
      <h2 style="color: #000;">🎉 Congratulations!</h2>

      <p>Hi ${name},</p>

      <p style="margin: 20px 0;">
        ${prize.message ?? "Congratulations! You’ve won a free coupon code"}
      </p>

      <div style="
        display: inline-block;
        background: #f4f4f4;
        padding: 12px 20px;
        border-radius: 6px;
        font-size: 18px;
        font-weight: bold;
        letter-spacing: 1px;
        border: 1px dashed #ccc;
      ">
        ${prize.discountCode}
      </div>

      ${!prize.message ? `
        <p style="margin-top: 20px;">
          Save it and use it on your next order to enjoy a surprise reward at checkout!
        </p>
      ` : ""}

      <p>
        Don’t wait too long — rewards like this don’t stick around forever 😉
      </p>

      <hr style="margin: 30px 0;" />

      <p style="font-size: 12px; color: #999;">
        Reward powered by ShopXR Post Purchase Gamification
      </p>
    </div>
  `;
};