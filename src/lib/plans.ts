export type PaidPlanId = "starter" | "pro" | "max";

export type PaidPlan = {
  id: PaidPlanId;
  name: string;
  priceUsd: number;
  reels: number;
  popular?: boolean;
  priceEnv: string;
  defaultPriceId: string;
};

/** Monthly subscriptions. Default price IDs are the MenuReel AI test-mode prices. */
export const PAID_PLANS: PaidPlan[] = [
  { id: "starter", name: "Starter", priceUsd: 19, reels: 10, priceEnv: "STRIPE_PRICE_STARTER", defaultPriceId: "price_1UsUE9PMxqh9Z7aXrQsPrJ79" },
  { id: "pro", name: "Pro", priceUsd: 39, reels: 25, popular: true, priceEnv: "STRIPE_PRICE_PRO", defaultPriceId: "price_1UsUEBPMxqh9Z7aXFRJFtz4L" },
  { id: "max", name: "Max", priceUsd: 79, reels: 60, priceEnv: "STRIPE_PRICE_MAX", defaultPriceId: "price_1UsUECPMxqh9Z7aXxoEzWyKh" },
];

export function paidPlan(id: string | null | undefined): PaidPlan | null {
  return PAID_PLANS.find((p) => p.id === id) ?? null;
}

export function priceIdFor(plan: PaidPlan): string {
  return process.env[plan.priceEnv]?.trim() || plan.defaultPriceId;
}

export function planForPriceId(priceId: string | null | undefined): PaidPlan | null {
  if (!priceId) return null;
  return PAID_PLANS.find((p) => priceIdFor(p) === priceId) ?? null;
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}
