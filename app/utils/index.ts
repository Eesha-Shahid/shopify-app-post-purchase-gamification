import { TABLE_LABELS } from "app/constants";
import { FilterKeys } from "app/constants/enums";
import { CustomFile, IShopifyOrder } from "app/definitions/types";
import crypto from "node:crypto";
import { HttpError } from "./error";
import { cors } from "remix-utils/cors";
import { error } from "./logger";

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
): Response => {
  const errorMessage = error instanceof Error ? error.message : String(error);

  return Response.json(
    {
      message: message ?? getStatusText(status),
      error: errorMessage,
      timestamp: Date.now(),
    },
    { status },
  );
};

export const getStatusText = (status: number): string => {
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
        ...(prevState[parent] as Record<string, unknown>),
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

export async function authenticateCron(request: Request): Promise<Response> {
  const ctx = "cron/sync-analytics.ts";
  try {
    const secret = request.headers.get("x-cron-secret");
    if (secret !== process.env.CRON_SECRET) {
      error(ctx, `Missing CRON Secret 401 ${getStatusText(401)}`);
      throw new HttpError("Missing CRON Secret", 401);
    }
    return prepareSuccessResponse(null, "Cron Job Request Authenticated")
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed To Authenticate Cron Job Request") 
  }
}

export function signGameToken(token: string) {
  return crypto
    .createHmac("sha256", process.env.SHOPIFY_API_SECRET!)
    .update(`token=${token}`)
    .digest("hex");
}

// `locale` (e.g. "it") is passed as ?loc= and picks the game language; without it the game shows English.
export function buildGameLink(shop: string, token: string, hmac: string, locale?: string | null) {
  const localeParam = locale ? `&loc=${encodeURIComponent(locale)}` : "";
  return `${process.env.VITE_APP_URL}?shop=${shop}&token=${token}&hmac=${hmac}${localeParam}`
}

export const unwrap = async <T>(response: Response): Promise<T> => {
  const result = await response.json();
  if (result.error) throw new HttpError(result.error, response.status);
  return result.data as T;
};

export function computeOrderGrossAndDiscount(order: IShopifyOrder) {
  let grossProduct = 0; // gross before discounts (products only)
  let discountsTotal = 0; // total discounts applied to this order

  for (const li of order.lineItems.nodes) {
    const unit = Number(li.originalUnitPriceSet.shopMoney.amount);
    const qty = li.quantity;

    // Gross = unit price before discounts * quantity
    grossProduct += unit * qty;

    // Sum all discount allocations on this line
    for (const alloc of li.discountAllocations ?? []) {
      const allocAmount = Number(alloc.allocatedAmountSet.shopMoney.amount);
      discountsTotal += allocAmount;
    }
  }

  return { grossProduct, discountsTotal };
}

const ELIGIBLE_GAME_TYPES = [1, 2]; // TreasureBox, BlindBox

export const resolveGameVisualsForSave = (campaign: {
  gameType: number;
  gameVisualsEnabled?: boolean;
  backgroundImage?: CustomFile | null;
  backgroundImageMobile?: CustomFile | null;
  giftBoxClosedImage?: CustomFile | null;
  giftBoxOpenImage?: CustomFile | null;
  textFont?: string | null;
  buttonTextFont?: string | null;
  congratsMessageColorEnabled?: boolean;
  congratsMessageColor?: string | null;
  playAgainTextColorEnabled?: boolean;
  playAgainTextColor?: string | null;
  playAgainButtonColorEnabled?: boolean;
  playAgainButtonColor?: string | null;
  playAgainButtonBorderColorEnabled?: boolean;
  playAgainButtonBorderColor?: string | null;
}) => {
  const eligible =
    campaign.gameVisualsEnabled === true &&
    ELIGIBLE_GAME_TYPES.includes(campaign.gameType);

  if (eligible) {
    return {
      eligible,
      values: {
        gameVisualsEnabled: true,
        backgroundImage: campaign.backgroundImage ?? null,
        backgroundImageMobile: campaign.backgroundImageMobile ?? null,
        giftBoxClosedImage: campaign.giftBoxClosedImage ?? null,
        giftBoxOpenImage: campaign.giftBoxOpenImage ?? null,
        textFont: campaign.textFont ?? null,
        buttonTextFont: campaign.buttonTextFont ?? null,
        congratsMessageColorEnabled: Boolean(campaign.congratsMessageColorEnabled),
        congratsMessageColor: campaign.congratsMessageColorEnabled
          ? (campaign.congratsMessageColor ?? null)
          : null,
        playAgainTextColorEnabled: Boolean(campaign.playAgainTextColorEnabled),
        playAgainTextColor: campaign.playAgainTextColorEnabled
          ? (campaign.playAgainTextColor ?? null)
          : null,
        playAgainButtonColorEnabled: Boolean(campaign.playAgainButtonColorEnabled),
        playAgainButtonColor: campaign.playAgainButtonColorEnabled
          ? (campaign.playAgainButtonColor ?? null)
          : null,
        playAgainButtonBorderColorEnabled: Boolean(
          campaign.playAgainButtonBorderColorEnabled,
        ),
        playAgainButtonBorderColor: campaign.playAgainButtonBorderColorEnabled
          ? (campaign.playAgainButtonBorderColor ?? null)
          : null,
      },
    };
  }

  // Not eligible: strip everything back to defaults regardless of what was submitted.
  return {
    eligible,
    values: {
      gameVisualsEnabled: false,
      backgroundImage: null,
      backgroundImageMobile: null,
      giftBoxClosedImage: null,
      giftBoxOpenImage: null,
      textFont: null,
      buttonTextFont: null,
      congratsMessageColorEnabled: false,
      congratsMessageColor: null,
      playAgainTextColorEnabled: false,
      playAgainTextColor: null,
      playAgainButtonColorEnabled: false,
      playAgainButtonColor: null,
      playAgainButtonBorderColorEnabled: false,
      playAgainButtonBorderColor: null,
    },
  };
};

export function replaceFilesForCompare(value: unknown): unknown {
  if (value instanceof File) {
    // File objects always stringify to "{}" regardless of content —
    // swap in a real, comparable descriptor so the dirty-check can
    // actually tell two different files apart.
    return { __file: true, name: value.name, size: value.size, lastModified: value.lastModified };
  }
  if (Array.isArray(value)) {
    return value.map(replaceFilesForCompare);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        replaceFilesForCompare(v),
      ]),
    );
  }
  return value;
}

export interface KlaviyoFlowTrigger {
  id: string;
  name: string;
  status: 'live' | 'manual' | 'draft';
  archived: boolean;
}

export function isFlowLiveAndActive(flows: KlaviyoFlowTrigger[]): boolean {
  return flows.some((f) => f.status === "live" && !f.archived);
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export function toNumericThemeId(id: string | null | undefined): string | null {
  if (!id) return null;
  const parts = id.split("/");
  return parts[parts.length - 1];
}

export function resolveEmailRecipient(shopOwnerEmail: string): string {
  return process.env.TEST_EMAIL_OVERRIDE || shopOwnerEmail;
}