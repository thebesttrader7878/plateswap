import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { newId } from "@/lib/ids";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const rows = await sql<{ id: string; name: string; count: number | string }>(
    `select c.id, c.name, (select count(*) from reels r where r.category_id = c.id and r.user_id = $1) as count
     from categories c where c.user_id = $1 order by lower(c.name)`,
    [user.id],
  );
  return json({ categories: rows.map((row) => ({ id: row.id, name: row.name, count: Number(row.count) })) });
}

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => null)) as { name?: string } | null;
  const name = (body?.name ?? "").trim().slice(0, 40);
  if (!name) return friendlyError("Give the category a name.");
  const existing = await sql("select id from categories where user_id = $1 and lower(name) = lower($2)", [user.id, name]);
  if (existing[0]) return friendlyError("You already have a category with that name.");
  const id = newId();
  await sql("insert into categories (id, user_id, name) values ($1, $2, $3)", [id, user.id, name]);
  return json({ id, name });
}
