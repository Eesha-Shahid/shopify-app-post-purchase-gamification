import { translate } from "app/utils/i18n.server";

export const generateCustomPrizeEmail = (
  prize: {
    name: string;
    image?: string;
    message?: string;
  },
  name: string,
  language = "en",
) => {
  const t = (key: string, params?: Record<string, unknown>) =>
    translate(language, key, params);
  const defaultMessage = t("customPrize.defaultMessage", { prizeName: prize.name });

  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
      <h2 style="color: #000;">${t("customPrize.heading")}</h2>

      <p>${t("common.greeting", { name })}</p>

      <p style="margin: 20px 0;">
        ${prize.message ?? defaultMessage}
      </p>

      ${
        prize.image
          ? `
        <div style="margin: 20px 0;">
          <img 
            src="${prize.image}" 
            alt="${t("customPrize.prizeImageAlt")}" 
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
        ${t("customPrize.contactSoon")}
      </p>`
      }

      <p>
        ${t("customPrize.stayTuned")}
      </p>

      <hr style="margin: 30px 0;" />

      <p style="font-size: 12px; color: #999;">
        ${t("discountCode.footer")}
      </p>
    </div>
  `;
};
