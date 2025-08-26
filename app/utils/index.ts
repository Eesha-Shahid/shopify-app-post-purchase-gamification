import { TABLE_LABELS } from "app/constants";
import { AcceptedFileType, FilterKeys } from "app/constants/enums";
import { CustomFile } from "app/models";

export type ResponsePayload<T> = {
  data: T;
  message?: string | null;
  status?: number;
  error?: string;
};

export const prepareSuccessResponse = <T>(
  data: T,
  message: string | null = "OK",
  status: number = 200
) => {
  return Response.json(
    { message, data },
    { status }
  );
};

export const resolveAll = async(promises: Promise<Response>[]) => {
  const responses = await Promise.all(promises);
  return await Promise.all(responses.map(r => r.json()));
}

export const prepareFailedResponse = (error: unknown, message: string | null, status: number = 500) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  return Response.json({ message: message ?? getStatusText(status), error: errorMessage }, { status });
};

const getStatusText = (status: number): string => {
  switch (status) {
    case 400: return "Bad Request";
    case 401: return "Unauthorized";
    case 403: return "Forbidden";
    case 404: return "Not Found";
    case 500: return "Internal Server Error";
    default: return "Error";
  }
};

export const capitalize = (s: string) =>
  s
    ? s
        .split(" ")
        .map(word =>
          word
            .split("-")
            .map(
              part =>
                part.charAt(0).toUpperCase() + part.slice(1)
            )
            .join("-")
        )
        .join(" ")
    : "";

export const isEmpty = (value: string | string[]): boolean => {
  return Array.isArray(value) ? value.length === 0 : !value;
};

export const disambiguateLabel = (key: string, value: string | [number, number]): string => {
  switch (key) {
    case FilterKeys.NAME:
      return `Name is ${value}`;
    case FilterKeys.STATUS:
      return `Status is ${value}`;
    default:
      return String(value);
  }
};

export const getToneForLabel = (label: string): string => {
  const found = Object.values(TABLE_LABELS).find(option => option.label === label);
  return found?.tone ?? 'info';
};

export const isFileFormatValid = (acceptedTypes: AcceptedFileType[], file: File): boolean => {
  const name = file.name.toLowerCase();
  const invalidImage = (acceptedTypes.includes(AcceptedFileType.JPEG) || acceptedTypes.includes(AcceptedFileType.PNG)) && (!name.endsWith('.jpg') && !name.endsWith('.jpeg') && !name.endsWith('.png'))

  if (invalidImage) {
    return false;
  }

  return true;
};

export const getFileUrl = (file: CustomFile | File | null | undefined): string | undefined => {
  if (!file) return undefined;

  const url = (file as CustomFile)?.url;

  if (!url) return undefined;

  return url instanceof File
    ? window.URL.createObjectURL(url)
    : (url as string);
}

export const toDateTime = (dateStr: string, timeStr: string): Date => {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hours, minutes] = timeStr.split(":").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day, hours, minutes, 0, 0));
  return date;
}

export const formatDateString = (dateStr: string | null): Date => {
  if (!dateStr) return new Date();
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export const parseDateTime = (date: Date): { dateStr: string; timeStr: string } => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");

  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${hours}:${minutes}`,
  };
};

export const parseTime = (dateTimeStr: string): string => {
  const date = new Date(dateTimeStr);
  const options: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: 'numeric',
  };
  return date.toLocaleDateString("en-GB", options);
}

export const parseDate = (dateTimeStr: string): string => {
  const date = new Date(dateTimeStr);
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  return date.toLocaleDateString("en-GB", options);
}

export const updateState = <T extends object>(
  prevState: T,
  fieldName: string,
  value: unknown
): T => {
  if (fieldName.includes(".")) {
    const [parent, child] = fieldName.split(".") as [keyof T, string];
    return {
      ...prevState,
      [parent]: {
        ...(prevState[parent] as any),
        [child]: value,
      },
    };
  } else {
    return {
      ...prevState,
      [fieldName]: value,
    } as T;
  }
}
