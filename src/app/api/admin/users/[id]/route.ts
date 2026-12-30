import { isAdmin, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { isSafeId } from "@/lib/ids";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isAdmin(user)) return friendlyError("Not found.", 404);
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Not found.", 404);
  const body = (await request.json().catch(() => null)) as { monthlyAllowance?: number } | null;
  const allowance = Number(body?.monthlyAllowance);
  if (!Number.isInteger(allowance) || allowance < 0 || allowance > 1000) {
    return friendlyError("Enter a whole number of reels.");
  }
  await sql("update users set monthly_allowance = $1 where id = $2", [allowance, id]);
  return json({ ok: true });
}
