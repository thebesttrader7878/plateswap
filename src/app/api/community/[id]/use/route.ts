import { requireUser } from "@/lib/auth";
import { getTemplate } from "@/lib/community";
import { sql } from "@/lib/db";
import { getFileMeta, readFileBytes, saveFile } from "@/lib/files";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { isSafeId } from "@/lib/ids";

export const dynamic = "force-dynamic";

/** Copies the template's inputs into files owned by the viewer. The original is never modified. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Template not found.", 404);
  const template = await getTemplate(id);
  if (!template) return friendlyError("Template not found.", 404);
  const reels = await sql<{ video_file_id: string; dish_file_id: string; background_file_id: string; note: string | null; duration_seconds: number }>(
    "select video_file_id, dish_file_id, background_file_id, note, duration_seconds from reels where id = $1",
    [template.reel_id],
  );
  const reel = reels[0];
  if (!reel) return friendlyError("Template not found.", 404);

  async function copy(fileId: string, kind: string) {
    const meta = await getFileMeta(fileId);
    if (!meta) return null;
    const bytes = await readFileBytes(meta);
    if (!bytes) return null;
    const saved = await saveFile({
      userId: user instanceof Response ? "" : user.id,
      kind,
      contentType: meta.content_type,
      bytes,
      durationSeconds: meta.duration_seconds,
    });
    return saved;
  }

  const video = await copy(reel.video_file_id, "video");
  const dish = await copy(reel.dish_file_id, "dish");
  const background = await copy(reel.background_file_id, "background");
  if (!video || !dish || !background) return friendlyError("This template's files are no longer available.", 410);
  await sql("update shared_templates set use_count = use_count + 1 where id = $1", [id]);
  return json({
    videoFileId: video.id,
    dishFileId: dish.id,
    backgroundFileId: background.id,
    durationSeconds: video.durationSeconds ?? reel.duration_seconds,
    note: reel.note ?? "",
    title: template.title,
  });
}
