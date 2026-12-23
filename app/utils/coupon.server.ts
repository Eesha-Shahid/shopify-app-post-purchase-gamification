import { createHash } from "crypto";
import { ICouponAutoGenerateConfig } from "app/definitions/types";

// Crockford base32 (no I, L, O, U); 256 % 32 === 0 so no modulo bias
const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export interface CouponGenerationParams {
  config: ICouponAutoGenerateConfig;
  prizeID: number;
  prizeName: string;
  campaignID: number;
  campaignName: string;
  sessionID: string;
  /** Numeric Shopify customer ID of the winner (the coupon is locked to them). */
  customerID: number;
  orderID: number;
  orderNumber: number;
}

/**
 * Deterministic per (session, prize): a retry of the same win produces the
 * same code, so "already exists" can be reused instead of duplicated.
 */
export const buildCouponCode = (sessionID: string, prizeID: number): string => {
  const digest = createHash("sha256").update(`${sessionID}:${prizeID}`).digest();
  let code = "";
  for (let i = 0; i < 12; i++) code += CODE_ALPHABET[digest[i] % 32];
  return code;
};

const sanitizeTag = (value: string) =>
  value.replace(/[,\n\r]/g, " ").replace(/\s+/g, " ").trim().slice(0, 255);

export const buildCouponTags = (
  campaignID: number,
  campaignName: string,
  orderNumber: number,
  orderID: number,
) => [
  sanitizeTag(`${campaignName} (ID: ${campaignID})`),
  sanitizeTag(`Order ${orderNumber} (ID: ${orderID})`),
];

/** 1 = first payment, 0 = every payment, n = first n payments. */
const buildRecurringCycleLimit = (cfg: ICouponAutoGenerateConfig) => {
  if (cfg.purchaseType === "ONE_TIME") return undefined;
  switch (cfg.recurringPayments) {
    case "ALL_PAYMENTS":
      return 0;
    case "SET_NUMBER":
      return cfg.recurringCycleLimit ?? 2;
    default:
      return 1;
  }
};

export const buildDiscountInput = (
  p: CouponGenerationParams,
  code: string,
  now = new Date(),
) => {
  const cfg = p.config;
  // Shopify rejects these two fields on shops without subscriptions, even when
  // they only restate the default (one-time only). Send them only when needed.
  const includePurchaseType = cfg.purchaseType !== "ONE_TIME";
  const appliesOnOneTimePurchase = cfg.purchaseType !== "SUBSCRIPTION";
  const appliesOnSubscription = true;
  const recurringCycleLimit = buildRecurringCycleLimit(cfg);

  const input: Record<string, unknown> = {
    title: `${p.prizeName} (${code})`.slice(0, 255), // customers can see this
    code,
    startsAt: now.toISOString(),
    endsAt: cfg.setEndDate && cfg.endsAt ? cfg.endsAt : null,
    context: { customers: { add: [`gid://shopify/Customer/${p.customerID}`] } },
    tags: buildCouponTags(p.campaignID, p.campaignName, p.orderNumber, p.orderID),
  };

  if (cfg.usageLimit != null) input.usageLimit = cfg.usageLimit;

  const min = cfg.minimumRequirement;
  if (min.type === "SUBTOTAL" && min.greaterThanOrEqualToSubtotal > 0) {
    input.minimumRequirement = {
      subtotal: {
        greaterThanOrEqualToSubtotal: String(min.greaterThanOrEqualToSubtotal),
      },
    };
  } else if (min.type === "QUANTITY" && min.greaterThanOrEqualToQuantity > 0) {
    input.minimumRequirement = {
      quantity: {
        greaterThanOrEqualToQuantity: String(min.greaterThanOrEqualToQuantity),
      },
    };
  }

  if (recurringCycleLimit !== undefined)
    input.recurringCycleLimit = recurringCycleLimit;

  if (cfg.settingsType === "FREE_SHIPPING") {
    input.destination =
      cfg.countriesType === "SELECTED"
        ? { countries: { add: cfg.countries.map((c) => c.code) } }
        : { all: true };
    if (cfg.maximumShippingPrice != null && cfg.maximumShippingPrice > 0) {
      input.maximumShippingPrice = String(cfg.maximumShippingPrice);
    }
    if (includePurchaseType) {
      input.appliesOnOneTimePurchase = appliesOnOneTimePurchase;
      input.appliesOnSubscription = appliesOnSubscription;
    }
    return { kind: "FREE_SHIPPING" as const, input };
  }

  const value = Number(cfg.discountValue);
  input.customerGets = {
    value:
      cfg.discountValueType === "PERCENTAGE"
        ? { percentage: Number((value / 100).toFixed(4)) }
        : {
            discountAmount: {
              amount: String(value),
              // "Only apply once per order" => split across items, not per item
              appliesOnEachItem: !cfg.appliesOncePerOrder,
            },
          },
    items:
      cfg.appliesToType === "COLLECTIONS"
        ? { collections: { add: cfg.appliesToResources.map((r) => r.id) } }
        : {
            products: {
              productsToAdd: cfg.appliesToResources
                .filter((r) => !r.variantIds?.length)
                .map((r) => r.id),
              productVariantsToAdd: cfg.appliesToResources.flatMap(
                (r) => r.variantIds ?? [],
              ),
            },
          },
    ...(includePurchaseType
      ? { appliesOnOneTimePurchase, appliesOnSubscription }
      : {}),
  };
  return { kind: "AMOUNT_OFF" as const, input };
};