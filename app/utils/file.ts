import { AcceptedFileType } from "app/constants/enums";
import { CustomFile } from "app/definitions/types";

export const isFileFormatValid = (
  acceptedTypes: AcceptedFileType[],
  file: File,
): boolean => {
  const name = file.name.toLowerCase();
  const invalidImage =
    (acceptedTypes.includes(AcceptedFileType.JPEG) ||
      acceptedTypes.includes(AcceptedFileType.PNG) ||
      acceptedTypes.includes(AcceptedFileType.WEBP)) &&
    !name.endsWith(".jpg") &&
    !name.endsWith(".jpeg") &&
    !name.endsWith(".png") && 
    !name.endsWith(".webp");

  if (invalidImage) {
    return false;
  }

  return true;
};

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