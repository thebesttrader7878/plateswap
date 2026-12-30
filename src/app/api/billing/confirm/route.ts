import { requireUser } from "@/lib/auth";
import { confirmCheckoutSession } from "@/lib/billing";
import { friendlyError, json } from "@/lib/http";
import { stripeConfigured } from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!stripeConfigured()) return friendlyError("Checkout is coming soon.", 503);
  const sessionId = new URL(request.url).searchParams.get("session_id") ?? "";
  try {
    const result = await confirmCheckoutSession(sessionId, user.id);
    if (!result.ok) return friendlyError(result.reason ?? "Could not confirm checkout.", 400);
    return json({ ok: true, plan: result.plan });
  } catch (error) {
    console.error("confirm failed", error instanceof Error ? error.message : error);
    return friendlyError("Could not confirm checkout.", 502);
  }
}
