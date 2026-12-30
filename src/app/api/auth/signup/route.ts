import { createSession, hashPassword, normalizeEmail, sessionCookie } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { newId } from "@/lib/ids";
import { DEFAULT_MONTHLY_ALLOWANCE } from "../../../../../config/limits";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  if (!email.includes("@") || password.length < 8) {
    return friendlyError("Use an email and a password of at least 8 characters.");
  }
  const existing = await sql("select id from users where email = $1", [email]);
  if (existing[0]) return friendlyError("That email already has an account. Please sign in.");
  const id = newId();
  await sql(
    "insert into users (id, email, password_hash, monthly_allowance, onboarded) values ($1, $2, $3, $4, 0)",
    [id, email, await hashPassword(password), DEFAULT_MONTHLY_ALLOWANCE],
  );
  const token = await createSession(id);
  const response = json({ ok: true });
  response.headers.set("set-cookie", sessionCookie(token));
  return response;
}
