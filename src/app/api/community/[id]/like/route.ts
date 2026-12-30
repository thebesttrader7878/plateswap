import { requireUser } from "@/lib/auth";
import { getTemplate } from "@/lib/community";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { isSafeId } from "@/lib/ids";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Template not found.", 404);
  const template = await getTemplate(id);
  if (!template) return friendlyError("Template not found.", 404);
  const existing = await sql("select 1 as x from template_likes where template_id = $1 and user_id = $2", [id, user.id]);
  if (existing[0]) {
    await sql("delete from template_likes where template_id = $1 and user_id = $2", [id, user.id]);
  } else {
    await sql("insert into template_likes (template_id, user_id) values ($1, $2)", [id, user.id]);
  }
  const count = await sql<{ n: number | string }>("select count(*) as n from template_likes where template_id = $1", [id]);
  return json({ liked: !existing[0], likes: Number(count[0]?.n ?? 0) });
}
