import { z } from "zod";

const WinningProbabilitySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal(1),
    value: z.preprocess(
      (val) => (val === null || val === "" ? 0 : Number(val)),
      z.number().min(1, { message: "Percentage is required" })
    ),
  }),
  z.object({
    mode: z.literal(2),
    value: z.preprocess(
      (val) => (val === null || val === "" ? 0 : Number(val)),
      z.number().min(1, { message: "Game Credit Count is required" })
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
    gameCredit: z.preprocess(
      (val) => (val === null || val === "" ? 0 : Number(val)),
      z.number().min(1, { message: "Game Credit is required" })
    ),
    prizes: z.array(PrizeSchema),
  })
  .superRefine((data, ctx) => {
    if (data.prizes.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one prize is required',
        path: ["prizes",0,"prizes"]
      })
    }

    const percentagePrizes = data.prizes.filter(
      (p) => p.winningProbability.mode === 1
    );

    if (percentagePrizes.length > 0) {
      const total = percentagePrizes.reduce(
        (sum, p) => sum + (p.winningProbability.value ?? 0),
        0
      );

      if (total !== 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Winning probabilities must add up to 100% (currently ${total}%)`,
          path: ["prizes",0,"prizes"],
        });
      }
    }
  });
