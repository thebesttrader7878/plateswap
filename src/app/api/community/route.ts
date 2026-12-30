import { listTemplates, optionalUser, templatesJson } from "@/lib/community";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await optionalUser(request);
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || null;
  const saved = url.searchParams.get("saved") === "1";
  if (saved && !viewer) return json({ templates: [], signedIn: false });
  const sort = url.searchParams.get("sort") === "likes" ? "likes" : null;
  const rows = await listTemplates({ q, savedBy: saved && viewer ? viewer.id : null, sort });
  return json({ templates: await templatesJson(rows, viewer?.id), signedIn: Boolean(viewer) });
}
