import { isAdmin, requireUser } from "@/lib/auth";
import { listTemplates, templatesJson } from "@/lib/community";
import { friendlyError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isAdmin(user)) return friendlyError("Not found.", 404);
  const rows = await listTemplates({ includeHidden: true });
  return json({ templates: await templatesJson(rows, user.id) });
}
