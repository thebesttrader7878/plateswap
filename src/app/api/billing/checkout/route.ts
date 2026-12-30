import { requireUser } from "@/lib/auth";
import { assertSameOriginMutation, friendlyError, json, requestOrigin } from "@/lib/http";
import { paidPlan, priceIdFor, stripeConfigured } from "@/lib/plans";
import { stripeRequest } from "@/lib/stripe";
import { subscriptionState } from "@/lib/billing";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!stripeConfigured()) return friendlyError("Checkout is coming soon.", 503);
  const body = (await request.json().catch(() => null)) as { plan?: string } | null;
  const plan = paidPlan(body?.plan);
  if (!plan) return friendlyError("Choose a plan.");
  const origin = requestOrigin(request);
  const state = await subscriptionState(user.id);
  try {
    const session = await stripeRequest<{ id: string; url: string }>("POST", "/checkout/sessions", {
      mode: "subscription",
      "line_items[0][price]": priceIdFor(plan),
      "line_items[0][quantity]": 1,
      client_reference_id: user.id,
      ...(state?.stripe_customer_id ? { customer: state.stripe_customer_id } : { customer_email: user.email }),
      "metadata[user_id]": user.id,
      "metadata[plan]": plan.id,
      "subscription_data[metadata][user_id]": user.id,
      "subscription_data[metadata][plan]": plan.id,
      success_url: `${origin}/plan?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/plan?checkout=cancel`,
      allow_promotion_codes: "true",
    });
    return json({ url: session.url });
  } catch (error) {
    console.error("checkout failed", error instanceof Error ? error.message : error);
    return friendlyError("Could not open checkout. Please try again.", 502);
  }
}
