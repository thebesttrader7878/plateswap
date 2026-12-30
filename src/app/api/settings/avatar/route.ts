import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deleteOwnedFiles, saveFile } from "@/lib/files";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { MAX_IMAGE_BYTES } from "../../../../../config/limits";

export const dynamic = "force-dynamic";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return friendlyError("Please choose a photo.");
  if (!IMAGE_TYPES.has(file.type)) return friendlyError("Please upload a JPG, PNG, or WebP photo.");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > Math.min(MAX_IMAGE_BYTES, 5 * 1024 * 1024)) return friendlyError("That photo is too large. Use one under 5 MB.");
  const saved = await saveFile({ userId: user.id, kind: "avatar", contentType: file.type, bytes });
  const previous = await sql<{ avatar_file_id: string | null }>("select avatar_file_id from users where id = $1", [user.id]);
  await sql("update users set avatar_file_id = $1 where id = $2", [saved.id, user.id]);
  if (previous[0]?.avatar_file_id) await deleteOwnedFiles(user.id, [previous[0].avatar_file_id]);
  return json({ ok: true, avatarUrl: `/api/community/avatar/${user.id}?v=${saved.id.slice(0, 8)}` });
}

export async function DELETE(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const previous = await sql<{ avatar_file_id: string | null }>("select avatar_file_id from users where id = $1", [user.id]);
  await sql("update users set avatar_file_id = null where id = $1", [user.id]);
  if (previous[0]?.avatar_file_id) await deleteOwnedFiles(user.id, [previous[0].avatar_file_id]);
  return json({ ok: true });
}
