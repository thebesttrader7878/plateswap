import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { isSafeId } from "@/lib/ids";

export const dynamic = "force-dynamic";

async function owned(userId: string, id: string) {
  if (!isSafeId(id)) return false;
  const rows = await sql("select id from categories where id = $1 and user_id = $2", [id, userId]);
  return Boolean(rows[0]);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!(await owned(user.id, id))) return friendlyError("Category not found.", 404);
  const body = (await request.json().catch(() => null)) as { name?: string } | null;
  const name = (body?.name ?? "").trim().slice(0, 40);
  if (!name) return friendlyError("Give the category a name.");
  const clash = await sql("select id from categories where user_id = $1 and lower(name) = lower($2) and id <> $3", [user.id, name, id]);
  if (clash[0]) return friendlyError("You already have a category with that name.");
  await sql("update categories set name = $1 where id = $2 and user_id = $3", [name, id, user.id]);
  return json({ ok: true, name });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!(await owned(user.id, id))) return friendlyError("Category not found.", 404);
  await sql("update reels set category_id = null where category_id = $1 and user_id = $2", [id, user.id]);
  await sql("delete from categories where id = $1 and user_id = $2", [id, user.id]);
  return json({ ok: true });
}
