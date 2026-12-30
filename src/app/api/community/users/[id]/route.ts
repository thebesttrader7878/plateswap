import { authorName, listTemplates, optionalUser, templatesJson } from "@/lib/community";
import { sql } from "@/lib/db";
import { friendlyError, json } from "@/lib/http";
import { isSafeId } from "@/lib/ids";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isSafeId(id)) return friendlyError("Profile not found.", 404);
  const rows = await sql<{ id: string; display_name: string | null; bio: string | null; avatar_file_id: string | null; created_at: string }>(
    "select id, display_name, bio, avatar_file_id, created_at from users where id = $1",
    [id],
  );
  const profile = rows[0];
  if (!profile) return friendlyError("Profile not found.", 404);
  const viewer = await optionalUser(request);
  const templates = await listTemplates({ authorId: id });
  return json({
    profile: {
      id: profile.id,
      name: authorName(profile.display_name),
      bio: profile.bio ?? "",
      avatarUrl: profile.avatar_file_id ? `/api/community/avatar/${profile.id}` : null,
      mine: viewer?.id === profile.id,
    },
    templates: await templatesJson(templates, viewer?.id),
    signedIn: Boolean(viewer),
  });
}
