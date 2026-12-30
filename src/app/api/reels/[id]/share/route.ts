import { requireUser } from "@/lib/auth";
import { cleanTags } from "@/lib/community";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { isSafeId, newId } from "@/lib/ids";

export const dynamic = "force-dynamic";

async function ownedReel(userId: string, id: string) {
  if (!isSafeId(id)) return null;
  const rows = await sql<{ id: string; status: string; output_file_id: string | null; note: string | null; title: string | null }>(
    "select id, status, output_file_id, note, title from reels where id = $1 and user_id = $2",
    [id, userId],
  );
  return rows[0] ?? null;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  const reel = await ownedReel(user.id, id);
  if (!reel) return friendlyError("Reel not found.", 404);
  const rows = await sql<{ id: string; title: string; description: string | null; tags: string | null; hidden: number }>(
    "select id, title, description, tags, hidden from shared_templates where reel_id = $1 and user_id = $2",
    [id, user.id],
  );
  const share = rows[0];
  return json({
    shared: Boolean(share),
    templateId: share?.id ?? null,
    title: share?.title ?? reel.title ?? "",
    description: share?.description ?? "",
    tags: share?.tags ?? "",
    hidden: share ? Number(share.hidden) === 1 : false,
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  const reel = await ownedReel(user.id, id);
  if (!reel) return friendlyError("Reel not found.", 404);
  if (reel.status !== "completed" || !reel.output_file_id) return friendlyError("Only finished reels can be shared.");
  const body = (await request.json().catch(() => null)) as { title?: string; description?: string; tags?: unknown } | null;
  const title = (body?.title ?? "").trim().slice(0, 80);
  if (!title) return friendlyError("Give your template a title.");
  const description = (body?.description ?? "").trim().slice(0, 500) || null;
  const tags = cleanTags(body?.tags) || null;
  const existing = await sql<{ id: string }>("select id from shared_templates where reel_id = $1 and user_id = $2", [id, user.id]);
  if (existing[0]) {
    await sql("update shared_templates set title = $1, description = $2, tags = $3 where id = $4 and user_id = $5", [
      title, description, tags, existing[0].id, user.id,
    ]);
    return json({ ok: true, templateId: existing[0].id });
  }
  const templateId = newId();
  await sql(
    "insert into shared_templates (id, reel_id, user_id, title, description, tags) values ($1, $2, $3, $4, $5, $6)",
    [templateId, id, user.id, title, description, tags],
  );
  return json({ ok: true, templateId });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  const reel = await ownedReel(user.id, id);
  if (!reel) return friendlyError("Reel not found.", 404);
  await sql("delete from shared_templates where reel_id = $1 and user_id = $2", [id, user.id]);
  return json({ ok: true });
}
