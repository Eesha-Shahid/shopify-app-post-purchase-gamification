import type { CustomFile } from "@src/types";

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
}

export const extractHmac = () => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("hmac");
  return token;
}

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