import { translate } from "app/utils/i18n.server";

export const generateDiscountCodeEmail = (
  prize: {
    discountCode: string;
    message?: string;
  },
  name: string,
  language = "en",
) => {
  const t = (key: string, params?: Record<string, unknown>) =>
    translate(language, key, params);

  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
      <h2 style="color: #000;">${t("discountCode.heading")}</h2>

      <p>${t("common.greeting", { name })}</p>

      <p style="margin: 20px 0;">
        ${prize.message ?? t("discountCode.defaultMessage")}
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
          ${t("discountCode.saveIt")}
        </p>
      ` : ""}

      <p>
        ${t("discountCode.dontWait")}
      </p>

      <hr style="margin: 30px 0;" />

      <p style="font-size: 12px; color: #999;">
        ${t("discountCode.footer")}
      </p>
    </div>
  `;
};
