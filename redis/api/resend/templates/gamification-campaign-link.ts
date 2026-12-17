import { translate } from "app/utils/i18n.server";

export const generateGamificationLinkEmail = (
  link: string,
  name: string,
  store: string,
  language = "en",
) => {
  const t = (key: string, params?: Record<string, unknown>) =>
    translate(language, key, params);

  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.5;">
      <h2 style="color: #000;">${t("campaignLink.heading")}</h2>
      <p>${t("common.greeting", { name })}</p>
      <p>${t("campaignLink.thanks", { store })}</p>
      <p>${t("campaignLink.body")}</p>
      <p>
        <a href="${link}" target="_blank" 
          style="display: inline-block; background: #252829; color: #fff; 
                 padding: 10px 20px; border-radius: 5px; text-decoration: none; font-weight: bold;">
          ${t("campaignLink.playNow")}
        </a>
      </p>
      <hr />
      <p style="font-size: 12px; color: #999;">
        ${t("campaignLink.footer")}
      </p>
    </div>
  `;
};
