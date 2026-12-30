import { applySubscription, confirmCheckoutSession, type StripeSubscription } from "@/lib/billing";
import { verifyStripeSignature } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) return Response.json({ error: "Webhook is not configured." }, { status: 503 });
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }
  const event = JSON.parse(payload) as { type: string; data: { object: Record<string, unknown> } };
  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as { id: string; client_reference_id?: string | null; metadata?: { user_id?: string } };
      const userId = session.client_reference_id || session.metadata?.user_id;
      if (userId && process.env.STRIPE_SECRET_KEY?.trim()) await confirmCheckoutSession(session.id, userId);
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.deleted"
    ) {
      await applySubscription(event.data.object as unknown as StripeSubscription, event.type === "customer.subscription.deleted");
    }
  } catch (error) {
    console.error("webhook failed", error instanceof Error ? error.message : error);
    return Response.json({ error: "Webhook handling failed." }, { status: 500 });
  }
  return Response.json({ received: true });
}
