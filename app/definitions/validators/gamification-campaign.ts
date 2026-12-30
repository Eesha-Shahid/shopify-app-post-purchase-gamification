import { z } from "zod";
import { ICouponAutoGenerateConfig, IGamificationCampaign } from "../types";
import { toDateTime } from "app/utils/date";

const WinningProbabilitySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal(1),
    value: z.preprocess(
      (val) => (val === null || val === "" ? 0 : Number(val)),
      z.number().min(1, { message: "Percentage is required" }),
    ),
  }),
  z.object({
    mode: z.literal(2),
    value: z.preprocess(
      (val) => (val === null || val === "" ? 0 : Number(val)),
      z.number().min(1, { message: "Game Credit Count is required" }),
    ),
  }),
]);

const WinnerLimitSchema = z.preprocess(
  (val) => (val === null || val === undefined ? null : Number(val)),
  z
    .number()
    .int("Maximum prize quantity must be a whole number")
    .min(1, "Maximum prize quantity must be at least 1")
    .nullable(),
);

const PrizeSchema = z.discriminatedUnion("type", [
  z
    .object({
      name: z.string().min(1, "Prize Name is required"),
      type: z.literal(1),
      couponMode: z.preprocess(
        (v) => v ?? "MANUAL",
        z.enum(["MANUAL", "AUTO_GENERATE"]),
      ),
      discountCode: z.string().nullable().optional(),
      couponAutoGenerate: z
        .custom<ICouponAutoGenerateConfig>()
        .nullable()
        .optional(),
      winningProbability: WinningProbabilitySchema,
      winnerLimit: WinnerLimitSchema.optional(),
    })
    .superRefine((prize, ctx) => {
      if (prize.couponMode === "MANUAL") {
        if (!prize.discountCode?.trim()) {
          ctx.addIssue({
            code: "custom",
            message: "Discount Code is required",
            path: ["discountCode"],
          });
        }
        return;
      }

      const cfg = prize.couponAutoGenerate;
      if (!cfg) {
        ctx.addIssue({
          code: "custom",
          message: "Coupon settings are required",
          path: ["couponAutoGenerate"],
        });
        return;
      }

      if (cfg.settingsType === "AMOUNT_OFF_PRODUCTS") {
        const v = Number(cfg.discountValue);
        const blank = cfg.discountValue == null || Number.isNaN(v);

        if (cfg.discountValueType === "PERCENTAGE") {
          if (blank || v <= 0) {
            ctx.addIssue({
              code: "custom",
              message: "Percentage is required",
              path: ["couponAutoGenerate", "discountValue"],
            });
          } else if (v > 100) {
            ctx.addIssue({
              code: "custom",
              message: "Percentage can't be more than 100",
              path: ["couponAutoGenerate", "discountValue"],
            });
          }
        } else if (blank || v <= 0) {
          ctx.addIssue({
            code: "custom",
            message: "Discount amount must be greater than 0",
            path: ["couponAutoGenerate", "discountValue"],
          });
        }

        if (!cfg.appliesToResources?.length) {
          ctx.addIssue({
            code: "custom",
            message:
              cfg.appliesToType === "COLLECTIONS"
                ? "Select at least one collection"
                : "Select at least one product",
            path: ["couponAutoGenerate", "appliesToResources"],
          });
        }
      }

      if (cfg.settingsType === "FREE_SHIPPING") {
        if (cfg.countriesType === "SELECTED" && !cfg.countries?.length) {
          ctx.addIssue({
            code: "custom",
            message: "Select at least one country",
            path: ["couponAutoGenerate", "countries"],
          });
        }
        if (
          cfg.maximumShippingPrice != null &&
          !(cfg.maximumShippingPrice > 0)
        ) {
          ctx.addIssue({
            code: "custom",
            message: "Shipping rate amount can't be blank.",
            path: ["couponAutoGenerate", "maximumShippingPrice"],
          });
        }
      }

      if (
        cfg.usageLimit != null &&
        !(Number.isInteger(cfg.usageLimit) && cfg.usageLimit >= 1)
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Discount limit must be greater than 0",
          path: ["couponAutoGenerate", "usageLimit"],
        });
      }

      if (
        cfg.purchaseType !== "ONE_TIME" &&
        cfg.recurringPayments === "SET_NUMBER" &&
        !(
          Number.isInteger(cfg.recurringCycleLimit) &&
          Number(cfg.recurringCycleLimit) >= 2
        )
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Number of payments must be greater than 1",
          path: ["couponAutoGenerate", "recurringCycleLimit"],
        });
      }
    }),
  z.object({
    name: z.string().min(1, "Prize name is required"),
    type: z.literal(2),
    products: z.array(z.number()).min(1, "At least one product is required"),
    winningProbability: WinningProbabilitySchema,
    winnerLimit: WinnerLimitSchema.optional(),
  }),
  z.object({
    name: z.string().min(1, "Prize Name is required"),
    type: z.literal(3),
    winningProbability: WinningProbabilitySchema,
    winnerLimit: WinnerLimitSchema.optional(),
  }),
  z.object({
    name: z.string().min(1, "Prize Name is required"),
    type: z.literal(4),
    winningProbability: WinningProbabilitySchema,
  }),
]);

export const GamificationCampaignSchema = z
  .object({
    name: z.string().min(1, "Campaign Name is required"),
    creditPerAmount: z.preprocess(
      (val) => (val === null || val === "" ? 0 : Number(val)),
      z.number().min(1, { message: "Game Credit is required" }),
    ),
    maxCredit: z.preprocess(
      (val) => (val === null || val === undefined ? null : Number(val)),
      z
        .number()
        .int("Maximum credits must be a whole number")
        .min(1, "Maximum credits must be at least 1")
        .nullable(),
    ),
    startDate: z.string().min(1, "Start Date is required"),
    startTime: z.string().min(1, "Start Time is required"),
    endDate: z.string().optional(),
    endTime: z.string().optional(),
    prizes: z.array(PrizeSchema),
    setEndDate: z.boolean().optional(),
    excludePosOrders: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.prizes.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one prize is required",
        path: ["prizes", -1, "prizes"],
      });
    }

    const percentagePrizes = data.prizes.filter(
      (p) => p.winningProbability.mode === 1,
    );

    if (percentagePrizes.length > 0) {
      const total = percentagePrizes.reduce(
        (sum, p) => sum + (p.winningProbability.value ?? 0),
        0,
      );

      if (total !== 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `The total prize winning probability must add up to 100% (currently ${total}%). Please adjust the winning probability percentage.`,
          path: ["prizes", -1, "prizes"],
        });
      }
    }

    const creditPrizes = data.prizes.filter(
      (p) => p.winningProbability.mode === 2,
    );

    const seenValues = new Set<number>();

    creditPrizes.forEach((p) => {
      const value = p.winningProbability.value;

      if (seenValues.has(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Game Credit Count values must be unique for each prize",
          path: ["prizes", -1, "prizes"],
        });
      }

      seenValues.add(value);
    });

    if (
      data.setEndDate &&
      (data as IGamificationCampaign).endDate &&
      (data as IGamificationCampaign).endTime
    ) {
      const start = toDateTime(
        (data as IGamificationCampaign).startDate,
        (data as IGamificationCampaign).startTime,
      );
      const end = toDateTime(
        (data as IGamificationCampaign).endDate,
        (data as IGamificationCampaign).endTime,
      );

      if (end < start) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End date cannot be before start date",
          path: ["endDate"],
        });
      }
    }
  });
