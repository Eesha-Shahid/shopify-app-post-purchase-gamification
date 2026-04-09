export const generateCustomPrizeEmail = (
  prize: {
    name: string;
    image?: string;
    message?: string;
  },
  name: string,
) => {
  const defaultMessage = `Congratulations! You have won the Grand Prize: ${prize.name}.`;

  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
      <h2 style="color: #000;">🏆 You Won!</h2>

      <p>Hi ${name},</p>

      <p style="margin: 20px 0;">
        ${prize.message ?? defaultMessage}
      </p>

      ${
        prize.image
          ? `
        <div style="margin: 20px 0;">
          <img 
            src="${prize.image}" 
            alt="Prize Image" 
            style="max-width: 100%; border-radius: 8px;"
          />
        </div>
      `
          : ""
      }

      ${
        prize.message
          ? ""
          : `<p style="margin-top: 20px;">
        We will contact you soon for the prize collection.
      </p>`
      }

      <p>
        Stay tuned — something exciting is on the way 🎁
      </p>

      <hr style="margin: 30px 0;" />

      <p style="font-size: 12px; color: #999;">
        Reward powered by ShopXR Post Purchase Gamification
      </p>
    </div>
  `;
};
