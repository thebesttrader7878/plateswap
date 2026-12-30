import { getTemplate, optionalUser } from "@/lib/community";
import { isAdmin } from "@/lib/auth";
import { getFileMeta, readFileBytes } from "@/lib/files";
import { isSafeId } from "@/lib/ids";

export const dynamic = "force-dynamic";

/** Serves the finished video of a shared template only. Hidden posts are visible to their owner and the admin. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isSafeId(id)) return new Response("Not found", { status: 404 });
  const viewer = await optionalUser(request);
  const template = await getTemplate(id, true);
  if (!template || !template.output_file_id) return new Response("Not found", { status: 404 });
  if (Number(template.hidden) === 1 && !(viewer && (viewer.id === template.user_id || isAdmin(viewer)))) {
    return new Response("Not found", { status: 404 });
  }
  const file = await getFileMeta(template.output_file_id);
  if (!file) return new Response("Not found", { status: 404 });
  const bytes = await readFileBytes(file);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": file.content_type || "video/mp4", "cache-control": "private, no-store", "accept-ranges": "none" },
  });
}
