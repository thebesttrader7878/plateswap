import { sql } from "@/lib/db";
import { getFileMeta, readFileBytes } from "@/lib/files";
import { isSafeId } from "@/lib/ids";

export const dynamic = "force-dynamic";

/** Profile photos are public, like a display name. Only serves files that are the user's current avatar. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isSafeId(id)) return new Response("Not found", { status: 404 });
  const rows = await sql<{ avatar_file_id: string | null }>("select avatar_file_id from users where id = $1", [id]);
  const avatarId = rows[0]?.avatar_file_id;
  if (!avatarId) return new Response("Not found", { status: 404 });
  const file = await getFileMeta(avatarId);
  if (!file || file.kind !== "avatar" || file.user_id !== id) return new Response("Not found", { status: 404 });
  const bytes = await readFileBytes(file);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": file.content_type, "cache-control": "public, max-age=60" },
  });
}
