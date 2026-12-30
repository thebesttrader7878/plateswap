import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const rows = await sql<{ onboarded: number }>("select onboarded from users where id = $1", [user.id]);
  return json({ show: Number(rows[0]?.onboarded ?? 1) === 0 });
}

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  await sql("update users set onboarded = 1 where id = $1", [user.id]);
  return json({ ok: true });
}
