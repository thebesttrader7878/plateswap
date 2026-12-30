/**
 * Stripe plans will plug in here later.
 * Today every account uses the free monthly allowance stored on the user row.
 * When payments arrive, map a Stripe customer and price to monthly_allowance
 * and keep enforcement in usage.ts.
 */
export type PlanId = "free";

export function planForUser(_userId: string): PlanId {
  return "free";
}
