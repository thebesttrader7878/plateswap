import { getTemplate, optionalUser, templatesJson } from "@/lib/community";
import { friendlyError, json } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Template not found.", 404);
  const viewer = await optionalUser(request);
  let row = await getTemplate(id);
  if (!row) {
    const hiddenRow = await getTemplate(id, true);
    if (hiddenRow && viewer && (viewer.id === hiddenRow.user_id || isAdmin(viewer))) row = hiddenRow;
  }
  if (!row) return friendlyError("Template not found.", 404);
  const [template] = await templatesJson([row], viewer?.id);
  return json({ template, signedIn: Boolean(viewer) });
}
