import { t } from "@src/i18n/tolgee";
import type { CustomFile, ICouponPrize, IPrize } from "@src/types";

export const getFileUrl = (
  file: CustomFile | File | null | undefined,
): string | undefined => {
  if (!file) return undefined;

  const url = (file as CustomFile)?.url;

  if (!url) return undefined;

  return url instanceof File
    ? window.URL.createObjectURL(url)
    : (url as string);
};

export const extractToken = () => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  return token;
};

export const extractHmac = () => {
  const params = new URLSearchParams(window.location.search);
  const hmac = params.get("hmac");
  return hmac;
};

export const extractShop = () => {
  const params = new URLSearchParams(window.location.search);
  const shop = params.get("shop");
  return shop;
};

export const capitalize = (s: string) =>
  s
    ? s
        .split(" ")
        .map((word) =>
          word
            .split("-")
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join("-"),
        )
        .join(" ")
    : "";

export const getPrizeMessage = (prize: IPrize): string => {
  if (prize.message?.trim()) return prize.message;

  const name = prize.name?.trim() ?? "";

  switch (prize.type) {
    case 1:
      return t("prize.couponMessage", {
        code: (prize as ICouponPrize).discountCode?.trim() ?? "",
      });
    case 2:
      return t("prize.productMessage", {
        productName: name || t("prize.productFallbackName"),
      });
    case 3:
      return t("prize.customMessage", { prizeName: name });
    default:
      return t("prize.noPrizeMessage");
  }
};

export const getGameHeader = (credits: number): string =>
  credits > 0
    ? t("header.creditsLeftCanPlay", { count: credits })
    : t("header.creditsLeftShopMore", { count: credits });
