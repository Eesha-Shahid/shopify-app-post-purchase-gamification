import { PRIZE_LABELS } from "@src/constants";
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
  if (prize.message && prize.message.trim() !== "") {
    return prize.message;
  }

  switch (prize.type) {
    case 1:
      return (prize as ICouponPrize).discountCode
        ? `You won a Coupon Code. Use this code on your next purchase: ${(prize as ICouponPrize).discountCode}`
        : `You won a ${prize.name}!`;
    case 2:
      return `You won a Free ${prize.name}. Check your email for details.`;
    case 3:
      return `You won a free ${prize.name}! We'll contact you soon.`;
    case 4:
      return "Better Luck Next Time";
    default:
      return `You won a ${capitalize(PRIZE_LABELS[prize.type])}!`;
  }
};
