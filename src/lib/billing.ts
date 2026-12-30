import { sql } from "./db";
import { paidPlan, planForPriceId, type PaidPlanId } from "./plans";
import { stripeRequest } from "./stripe";

/**
 * Plans: free (1 free reel total), starter / pro / max (monthly Stripe subscriptions),
 * and Business (custom, by inquiry). Paid plans are only active while the
 * Stripe subscription status is active or trialing.
 */
export type PlanId = "free" | PaidPlanId;

const ACTIVE = new Set(["active", "trialing"]);

export type SubscriptionState = {
  plan: string | null;
  monthly_allowance: number;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
};

export async function subscriptionState(userId: string): Promise<SubscriptionState | null> {
  const rows = await sql<SubscriptionState>(
    "select plan, monthly_allowance, stripe_customer_id, stripe_subscription_id, subscription_status from users where id = $1",
    [userId],
  );
  return rows[0] ?? null;
}

export function activePaidPlan(state: SubscriptionState | null): PaidPlanId | null {
  if (!state) return null;
  const plan = paidPlan(state.plan);
  if (!plan) return null;
  return ACTIVE.has(state.subscription_status ?? "") ? plan.id : null;
}

export async function activatePlan(userId: string, planId: PaidPlanId, info: { customerId?: string | null; subscriptionId?: string | null; status?: string | null }) {
  const plan = paidPlan(planId);
  if (!plan) return;
  await sql(
    `update users set plan = $1, monthly_allowance = $2,
       stripe_customer_id = coalesce($3, stripe_customer_id),
       stripe_subscription_id = coalesce($4, stripe_subscription_id),
       subscription_status = $5
     where id = $6`,
    [plan.id, plan.reels, info.customerId ?? null, info.subscriptionId ?? null, info.status ?? "active", userId],
  );
}

export async function downgradeToFree(userId: string, status: string) {
  await sql(
    "update users set plan = 'free', monthly_allowance = 1, subscription_status = $1 where id = $2",
    [status, userId],
  );
}

type CheckoutSession = {
  id: string;
  mode: string;
  status: string;
  payment_status: string;
  client_reference_id: string | null;
  customer: string | null;
  subscription: string | { id: string; status: string; items?: { data?: { price?: { id: string } }[] } } | null;
  metadata?: { user_id?: string; plan?: string };
};

/** Checks a Checkout Session with Stripe and, if it is paid and belongs to this user, turns the plan on. */
export async function confirmCheckoutSession(sessionId: string, userId: string): Promise<{ ok: boolean; plan?: PaidPlanId; reason?: string }> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return { ok: false, reason: "Invalid session." };
  const session = await stripeRequest<CheckoutSession>("GET", `/checkout/sessions/${sessionId}`, { "expand[]": "subscription" });
  const owner = session.client_reference_id || session.metadata?.user_id;
  if (owner !== userId) return { ok: false, reason: "That checkout belongs to another account." };
  if (session.mode !== "subscription" || session.status !== "complete") return { ok: false, reason: "Checkout is not complete yet." };
  const sub = typeof session.subscription === "object" && session.subscription ? session.subscription : null;
  const subId = sub?.id ?? (typeof session.subscription === "string" ? session.subscription : null);
  const priceId = sub?.items?.data?.[0]?.price?.id;
  const plan = planForPriceId(priceId) ?? paidPlan(session.metadata?.plan);
  if (!plan) return { ok: false, reason: "Unknown plan." };
  const status = sub?.status ?? (session.payment_status === "paid" ? "active" : session.payment_status);
  if (!ACTIVE.has(status)) return { ok: false, reason: "The subscription is not active." };
  await activatePlan(userId, plan.id, { customerId: session.customer, subscriptionId: subId, status });
  return { ok: true, plan: plan.id };
}

export type StripeSubscription = {
  id: string;
  status: string;
  customer: string;
  metadata?: { user_id?: string; plan?: string };
  items?: { data?: { price?: { id: string } }[] };
};

export async function applySubscription(sub: StripeSubscription, deleted = false) {
  let userId = sub.metadata?.user_id ?? null;
  if (!userId) {
    const rows = await sql<{ id: string }>(
      "select id from users where stripe_subscription_id = $1 or stripe_customer_id = $2 limit 1",
      [sub.id, sub.customer],
    );
    userId = rows[0]?.id ?? null;
  }
  if (!userId) return;
  const state = await subscriptionState(userId);
  // Ignore events for an older subscription after the user started a new one.
  if (state?.stripe_subscription_id && state.stripe_subscription_id !== sub.id && !deleted) return;
  const plan = planForPriceId(sub.items?.data?.[0]?.price?.id) ?? paidPlan(sub.metadata?.plan);
  if (!deleted && plan && ACTIVE.has(sub.status)) {
    await activatePlan(userId, plan.id, { customerId: sub.customer, subscriptionId: sub.id, status: sub.status });
  } else if (deleted || ["canceled", "unpaid", "incomplete_expired"].includes(sub.status)) {
    await downgradeToFree(userId, deleted ? "canceled" : sub.status);
  } else {
    await sql("update users set subscription_status = $1 where id = $2", [sub.status, userId]);
  }
}
