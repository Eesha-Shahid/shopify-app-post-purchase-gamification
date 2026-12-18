import { error, log } from "app/utils/logger";
import { HttpError } from "app/utils/error";
import { ShopContext } from "app/definitions/types";
import {
  buildCouponCode,
  buildDiscountInput,
  CouponGenerationParams,
} from "app/utils/coupon.server";
import {
  createDiscountCode,
  getDiscountByCode,
} from "app/api/shopify/shopify.server";

const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [500, 1500];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 429 / 5xx = Shopify busy or unreachable, worth another try. Anything else will fail again.
const isRetryable = (status: number) => status === 429 || status >= 500;

/**
 * Creates a one-customer discount code for a winner. Throws once the retries
 * are used up so the caller can fall back to another prize.
 */
export const generateWinnerCoupon = async (
  ctx: string,
  context: ShopContext,
  params: CouponGenerationParams,
): Promise<{ code: string; discountID: string }> => {
  const code = buildCouponCode(params.sessionID, params.prizeID);
  const { kind, input } = buildDiscountInput(params, code);
  let lastError = "Unknown error";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await createDiscountCode(context, kind, input);
    const result = await response.json();

    if (response.ok) {
      log(ctx, `Generated coupon ${code} for session ${params.sessionID}`);
      return { code, discountID: result.data };
    }

    // 409 = this session's code already exists (a retried request): reuse it
    if (response.status === 409) {
      const existing = await (await getDiscountByCode(context, code)).json();
      if (existing.data) return { code, discountID: existing.data };
    }

    lastError = result.error ?? "Failed to create discount code";
    error(
      ctx,
      `Coupon generation attempt ${attempt}/${MAX_ATTEMPTS} failed: ${lastError}`,
    );
    if (!isRetryable(response.status) || attempt === MAX_ATTEMPTS) break;
    await sleep(RETRY_DELAYS_MS[attempt - 1] ?? 1500);
  }

  throw new HttpError(lastError, 502);
};