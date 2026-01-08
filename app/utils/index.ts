import { TABLE_LABELS } from "app/constants";
import { AcceptedFileType, FilterKeys } from "app/constants/enums";
import { CustomFile, IShopifyOrder } from "app/definitions/types";
import z, { ZodSafeParseResult } from "zod";
import crypto from "node:crypto";
import { HttpError } from "./error";
import { cors } from "remix-utils/cors";

export type ResponsePayload<T> = {
  data: T;
  message?: string | null;
  status?: number;
  error?: string;
};

export const prepareSuccessResponse = <T>(
  data: T,
  message: string | null = "OK",
  status: number = 200,
) => {
  return Response.json({ message, data }, { status });
};

export const resolveAll = async (promises: Promise<Response>[]) => {
  const responses = await Promise.all(promises);
  return await Promise.all(responses.map((r) => r.json()));
};

export const prepareFailedResponse = (
  error: unknown,
  message: string | null,
  status: number = 500,
) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  return Response.json(
    { message: message ?? getStatusText(status), error: errorMessage },
    { status },
  );
};

const getStatusText = (status: number): string => {
  switch (status) {
    case 400:
      return "Bad Request";
    case 401:
      return "Unauthorized";
    case 403:
      return "Forbidden";
    case 404:
      return "Not Found";
    case 500:
      return "Internal Server Error";
    default:
      return "Error";
  }
};

export const capitalize = (s: string) =>
  s
    ? s
        .split(" ")
        .map((word) =>
          word
            .split("-")
            .map((part) => {
              // Handle 3d → 3D
              if (/^\d+d$/i.test(part)) {
                return part.toUpperCase();
              }

              return part.charAt(0).toUpperCase() + part.slice(1);
            })
            .join("-"),
        )
        .join(" ")
    : "";


export const isEmpty = (value: string | string[]): boolean => {
  return Array.isArray(value) ? value.length === 0 : !value;
};

export const disambiguateLabel = (
  key: string,
  value: string | [number, number],
): string => {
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
  const found = Object.values(TABLE_LABELS).find(
    (option) => option.label === label,
  );
  return found?.tone ?? "info";
};

export const isFileFormatValid = (
  acceptedTypes: AcceptedFileType[],
  file: File,
): boolean => {
  const name = file.name.toLowerCase();
  const invalidImage =
    (acceptedTypes.includes(AcceptedFileType.JPEG) ||
      acceptedTypes.includes(AcceptedFileType.PNG)) &&
    !name.endsWith(".jpg") &&
    !name.endsWith(".jpeg") &&
    !name.endsWith(".png");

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

export const parseDate = (dateStr: string | null): Date => {
  if (!dateStr) return new Date();
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const parseDateTime = (
  date: Date,
): { dateStr: string; timeStr: string } => {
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

export const toDateTime = (dateStr: string, timeStr: string): Date => {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hours, minutes] = timeStr.split(":").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day, hours, minutes, 0, 0));
  return date;
};

export const formatDateString = (dateTimeStr: string): string => {
  const date = new Date(dateTimeStr);
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  return date.toLocaleDateString("en-GB", options);
};

export const formatLocalDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const toLocalDate = (date: Date | string): Date => {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

export const getShopLocalDateTimeStrings = (timeZone: string, date = new Date()) => {
  // Use the same date for both date and time extraction
  const dtfDate = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const dtfTime = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const dateParts = dtfDate.formatToParts(date);
  const timeParts = dtfTime.formatToParts(date);

  const year = dateParts.find(p => p.type === "year")?.value ?? "0000";
  const month = dateParts.find(p => p.type === "month")?.value ?? "01";
  const day = dateParts.find(p => p.type === "day")?.value ?? "01";

  const hours = timeParts.find(p => p.type === "hour")?.value ?? "00";
  const minutes = timeParts.find(p => p.type === "minute")?.value ?? "00";

  return {
    dateStr: `${year}-${month}-${day}`, // "YYYY-MM-DD"
    timeStr: `${hours}:${minutes}`,     // "HH:MM"
  };
}

export const updateState = <T extends object>(
  prevState: T,
  fieldName: string,
  value: unknown,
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
};

export type ErrorPayload = {
  key: string;
  error: string;
  field?: string;
  index?: number;
};

export const parseError = <T>(
  validation: ZodSafeParseResult<z.infer<T>>,
): ErrorPayload => {
  const issue = validation?.error?.issues[0];
  if (!issue) return { key: "", error: "" };

  const error = issue.message;
  const key = issue.path[0].toString();

  let field: string | undefined;
  let index: number | undefined;

  if (issue.path[0] === "prizes" && typeof issue.path[1] === "number") {
    index = issue.path[1] as number;
    field = issue.path[2] as string;
  }

  return { key, error, field, index };
};

export const extractPrismaError = (error: any) => {
  const lines = error.split("\n").map((l: any) => l.trim());
  return lines[lines.length - 1];
};

export const areOverlappingDates = (
  currentStart: string,
  currentEnd: string | undefined,
  existingStart: string,
  existingEnd: string | undefined,
): boolean => {
  const newStart = new Date(currentStart).getTime();
  const newEnd = currentEnd ? new Date(currentEnd).getTime() : Number.POSITIVE_INFINITY;
  const oldStart = new Date(existingStart).getTime();
  const oldEnd = existingEnd ? new Date(existingEnd).getTime() : Number.POSITIVE_INFINITY;

  return newStart <= oldEnd && oldStart <= newEnd;
};

export const calculateCampaignStatus = (
  status: number,
  start: string,
  end: string | null
): number => {
  if (status === 2) return status;

  const now = new Date();
  const startDate =  new Date(start);
  const endDate = end ? new Date(end) : null;

  if (now < startDate) return 3;
  
  if (now >= startDate) {
    if (endDate) {
      if (now <= endDate) return 1;
      return 4;
    }
    return 1;
  }

  return status;
}

export const getGroupedOrders = (orders: IShopifyOrder[]): Map<string, Date[]> => {
  const customerOrders = new Map<string, Date[]>();

  for (const order of orders) {
    const customerId = order.customer?.id;
    if (!customerId) continue;

    const createdAt = new Date(order.createdAt);
    const existing = customerOrders.get(customerId) ?? [];
    existing.push(createdAt);
    customerOrders.set(customerId, existing);
  }

  return customerOrders;
};

/**
 * Wraps response with CORS headers consistently
 */
export async function withCors(request: Request, response: Response) {
  return cors(request, response, {
    methods: ["GET", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Accept",
      "Authorization",
      "X-Requested-With",
      "Application",
      "ip",
    ],
  });
}

export async function authenticateExternal(request: Request): Promise<Response> {
  try {
    const hmac = request.headers.get("X-Game-Hmac");
    const url = new URL(request.url);
    const shop = url.searchParams.get("shop");
    const token = url.searchParams.get("token");
  
    if (!shop || !hmac || !token) throw new HttpError("Missing Parameters In External Request", 400)
  
    const expectedHmac = signGameToken(token)
    if (expectedHmac !== hmac) throw new HttpError("Invalid HMAC", 401)
  
    return prepareSuccessResponse({ shop, token }, "External Request Authenticated")
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed To Authenticate External Request") 
  }

}

export function signGameToken(token: string) {
  return crypto
    .createHmac("sha256", process.env.SHOPIFY_API_SECRET!)
    .update(`token=${token}`)
    .digest("hex");
}

export function buildGameLink(token: string, hmac: string) {
  return `${process.env.VITE_APP_URL}?token=${token}&hmac=${hmac}`
}