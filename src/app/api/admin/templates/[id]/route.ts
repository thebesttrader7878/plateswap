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
  const body = (await request.json().catch(() => null)) as { hidden?: boolean } | null;
  await sql("update shared_templates set hidden = $1 where id = $2", [body?.hidden ? 1 : 0, id]);
  return json({ ok: true });
}
