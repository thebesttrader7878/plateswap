import { currentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { newId } from "@/lib/ids";
import { adminEmail } from "../../../../config/limits";

export const dynamic = "force-dynamic";

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function emailAdmin(inquiry: { name: string; business: string; email: string; reels: string; note: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY?.trim();
  const to = adminEmail();
  if (!key || !to) return false;
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "MenuReel AI <onboarding@resend.dev>";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: inquiry.email,
        subject: `MenuReel AI Business inquiry from ${inquiry.business}`,
        text: [
          `Name: ${inquiry.name}`,
          `Business: ${inquiry.business}`,
          `Email: ${inquiry.email}`,
          `Reels per month: ${inquiry.reels || "not given"}`,
          `Note: ${inquiry.note || "none"}`,
        ].join("\n"),
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const inquiry = {
    name: clean(body?.name, 120),
    business: clean(body?.business, 160),
    email: clean(body?.email, 200).toLowerCase(),
    reels: clean(body?.reelsPerMonth, 40),
    note: clean(body?.note, 2000),
  };
  if (!inquiry.name || !inquiry.business) return friendlyError("Please add your name and business.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email)) return friendlyError("Please add a valid email.");
  const user = await currentUser();
  const id = newId();
  await sql(
    "insert into business_inquiries (id, user_id, name, business, email, reels_per_month, note) values ($1, $2, $3, $4, $5, $6, $7)",
    [id, user?.id ?? null, inquiry.name, inquiry.business, inquiry.email, inquiry.reels || null, inquiry.note || null],
  );
  const emailed = await emailAdmin(inquiry);
  if (emailed) await sql("update business_inquiries set emailed = 1 where id = $1", [id]);
  return json({ ok: true });
}
