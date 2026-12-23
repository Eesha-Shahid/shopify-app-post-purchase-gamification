import { z } from "zod";
import { IGamificationCampaign } from "../types";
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

const PrizeSchema = z.discriminatedUnion("type", [
  z.object({
    name: z.string().min(1, "Prize Name is required"),
    type: z.literal(1),
    discountCode: z.string().min(1, "Discount Code is required"),
    winningProbability: WinningProbabilitySchema,
  }),
  z.object({
    name: z.string().min(1, "Prize name is required"),
    type: z.literal(2),
    products: z.array(z.number()).min(1, "At least one product is required"),
    winningProbability: WinningProbabilitySchema,
  }),
  z.object({
    name: z.string().min(1, "Prize Name is required"),
    type: z.literal(3),
    winningProbability: WinningProbabilitySchema,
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
