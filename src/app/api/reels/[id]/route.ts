import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deleteOwnedFiles } from "@/lib/files";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { queuePosition, tickQueue, type ReelRow } from "@/lib/queue";
import { signedFilePath } from "@/lib/signed-urls";
import { isDemoMode } from "@/lib/providers";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Reel not found.", 404);
  await tickQueue();
  const rows = await sql<ReelRow>("select * from reels where id = $1 and user_id = $2", [id, user.id]);
  const reel = rows[0];
  if (!reel) return friendlyError("Reel not found.", 404);
  return json({
    id: reel.id,
    status: reel.status,
    durationSeconds: reel.duration_seconds,
    title: (reel as ReelRow & { title?: string | null }).title ?? null,
    note: reel.note,
    queuePosition: await queuePosition(reel),
    error: reel.error_message,
    demoMode: isDemoMode(),
    previewUrl: reel.output_file_id ? await signedFilePath(reel.output_file_id, "user") : null,
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Reel not found.", 404);
  const rows = await sql<ReelRow>("select * from reels where id = $1 and user_id = $2", [id, user.id]);
  if (!rows[0]) return friendlyError("Reel not found.", 404);
  const body = (await request.json().catch(() => null)) as { title?: string | null; categoryId?: string | null } | null;
  if (!body) return friendlyError("Nothing to save.");
  if (body.title !== undefined) {
    const title = (body.title ?? "").trim().slice(0, 80) || null;
    await sql("update reels set title = $1 where id = $2 and user_id = $3", [title, id, user.id]);
  }
  if (body.categoryId !== undefined) {
    const categoryId = body.categoryId || null;
    if (categoryId) {
      if (!isSafeId(categoryId)) return friendlyError("Category not found.", 404);
      const owned = await sql("select id from categories where id = $1 and user_id = $2", [categoryId, user.id]);
      if (!owned[0]) return friendlyError("Category not found.", 404);
    }
    await sql("update reels set category_id = $1 where id = $2 and user_id = $3", [categoryId, id, user.id]);
  }
  return json({ ok: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Reel not found.", 404);
  const rows = await sql<ReelRow>("select * from reels where id = $1 and user_id = $2", [id, user.id]);
  const reel = rows[0];
  if (!reel) return friendlyError("Reel not found.", 404);
  await sql("delete from reels where id = $1 and user_id = $2", [id, user.id]);
  await deleteOwnedFiles(user.id, [
    reel.video_file_id,
    reel.dish_file_id,
    reel.background_file_id,
    reel.output_file_id ?? "",
  ]);
  return json({ ok: true });
}
