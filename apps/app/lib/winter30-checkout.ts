import { polar } from "@/lib/polar";
import { WINTER30_CODE, winter30Active } from "@/lib/pricing";
import { logError } from "@/lib/shared";

const DISCOUNT_LIST_LIMIT = 20;

/**
 * Polar's id for WINTER30, or null when the sale is over, the code isn't
 * in Polar, or the token can't list discounts. Checkout still opens: the
 * customer can type the code while Polar allows discount codes.
 */
export async function polarWinter30DiscountId(
  now: Date = new Date(),
): Promise<string | null> {
  if (!winter30Active(now)) return null;
  if (typeof polar.discounts?.list !== "function") return null;
  try {
    const listed = await polar.discounts.list({
      query: WINTER30_CODE,
      limit: DISCOUNT_LIST_LIMIT,
    });
    const items = listed?.items;
    if (!Array.isArray(items)) return null;
    const match = items.find(
      (item) => item.code?.toUpperCase() === WINTER30_CODE,
    );
    return match?.id ?? null;
  } catch (error) {
    logError(error as Error, { action: "polarWinter30DiscountId" });
    return null;
  }
}

/** Dodo discount codes to pre-apply, or undefined when the sale is over. */
export function winter30DodoCodes(
  now: Date = new Date(),
): string[] | undefined {
  if (!winter30Active(now)) return undefined;
  return [WINTER30_CODE];
}
