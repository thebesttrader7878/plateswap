import { getFileMeta, readFileBytes } from "@/lib/files";
import { isSafeId } from "@/lib/ids";
import { verifySignedFile } from "@/lib/signed-urls";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isSafeId(id)) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const ok = await verifySignedFile(id, "provider", url.searchParams.get("exp"), url.searchParams.get("sig"));
  if (!ok) return new Response("Not found", { status: 404 });
  const file = await getFileMeta(id);
  if (!file || file.kind === "output") return new Response("Not found", { status: 404 });
  const bytes = await readFileBytes(file);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": file.content_type,
      "cache-control": "private, no-store",
    },
  });
}
