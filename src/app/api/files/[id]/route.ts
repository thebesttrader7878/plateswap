import { requireUser } from "@/lib/auth";
import { getFileMeta, readFileBytes } from "@/lib/files";
import { isSafeId } from "@/lib/ids";
import { verifySignedFile } from "@/lib/signed-urls";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  if (!isSafeId(id)) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const ok = await verifySignedFile(id, "user", url.searchParams.get("exp"), url.searchParams.get("sig"));
  if (!ok) return new Response("Not found", { status: 404 });
  const file = await getFileMeta(id);
  if (!file || file.user_id !== user.id) return new Response("Not found", { status: 404 });
  const bytes = await readFileBytes(file);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": file.content_type,
      "cache-control": "private, no-store",
      "content-disposition": file.kind === "output" ? `attachment; filename="reel.mp4"` : "inline",
    },
  });
}
