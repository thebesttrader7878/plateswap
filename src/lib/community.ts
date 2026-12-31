import { sql } from "./db";
import { userFromToken, readSessionToken, type User } from "./auth";

export type TemplateRow = {
  id: string;
  reel_id: string;
  user_id: string;
  title: string;
  description: string | null;
  tags: string | null;
  hidden: number;
  use_count: number;
  created_at: string;
  output_file_id: string | null;
  duration_seconds: number;
  note: string | null;
  display_name: string | null;
  avatar_file_id: string | null;
  likes: number | string;
  saves: number | string;
};

export async function optionalUser(request: Request): Promise<User | null> {
  return userFromToken(readSessionToken(request));
}

export function authorName(displayName: string | null | undefined): string {
  const name = (displayName ?? "").trim();
  return name || "MenuReel AI creator";
}

export function splitTags(tags: string | null | undefined): string[] {
  return (tags ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export function cleanTags(raw: unknown): string {
  const list = Array.isArray(raw) ? raw.map(String) : String(raw ?? "").split(",");
  const seen = new Set<string>();
  for (const item of list) {
    const tag = item.trim().replace(/^#/, "").slice(0, 24);
    if (tag) seen.add(tag);
    if (seen.size >= 8) break;
  }
  return [...seen].join(", ");
}

const SELECT = `
  select t.id, t.reel_id, t.user_id, t.title, t.description, t.tags, t.hidden, t.use_count, t.created_at,
         r.output_file_id, r.duration_seconds, r.note,
         u.display_name, u.avatar_file_id,
         (select count(*) from template_likes l where l.template_id = t.id) as likes,
         (select count(*) from template_saves s where s.template_id = t.id) as saves
  from shared_templates t
  join reels r on r.id = t.reel_id
  join users u on u.id = t.user_id
`;

export async function listTemplates(options: {
  viewerId?: string | null;
  authorId?: string | null;
  savedBy?: string | null;
  q?: string | null;
  includeHidden?: boolean;
  sort?: "likes" | null;
}): Promise<TemplateRow[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (!options.includeHidden) where.push("t.hidden = 0");
  if (options.authorId) {
    params.push(options.authorId);
    where.push(`t.user_id = $${params.length}`);
  }
  if (options.savedBy) {
    params.push(options.savedBy);
    where.push(`t.id in (select template_id from template_saves where user_id = $${params.length})`);
  }
  if (options.q) {
    params.push(`%${options.q.toLowerCase()}%`);
    const p = `$${params.length}`;
    where.push(`(lower(t.title) like ${p} or lower(coalesce(t.description, '')) like ${p} or lower(coalesce(t.tags, '')) like ${p})`);
  }
  const sqlText = `${SELECT} ${where.length ? "where " + where.join(" and ") : ""} order by ${options.sort === "likes" ? "likes desc, t.created_at desc" : "t.created_at desc"} limit 120`;
  return sql<TemplateRow>(sqlText, params);
}

export async function getTemplate(id: string, includeHidden = false): Promise<TemplateRow | null> {
  const rows = await sql<TemplateRow>(
    `${SELECT} where t.id = $1 ${includeHidden ? "" : "and t.hidden = 0"}`,
    [id],
  );
  return rows[0] ?? null;
}

export async function viewerFlags(viewerId: string | null | undefined, templateIds: string[]) {
  const liked = new Set<string>();
  const saved = new Set<string>();
  if (!viewerId || templateIds.length === 0) return { liked, saved };
  const placeholders = templateIds.map((_, i) => `$${i + 2}`).join(", ");
  const likes = await sql<{ template_id: string }>(
    `select template_id from template_likes where user_id = $1 and template_id in (${placeholders})`,
    [viewerId, ...templateIds],
  );
  const saves = await sql<{ template_id: string }>(
    `select template_id from template_saves where user_id = $1 and template_id in (${placeholders})`,
    [viewerId, ...templateIds],
  );
  likes.forEach((row) => liked.add(row.template_id));
  saves.forEach((row) => saved.add(row.template_id));
  return { liked, saved };
}

export function templateJson(row: TemplateRow, viewerId: string | null | undefined, flags: { liked: Set<string>; saved: Set<string> }) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    tags: splitTags(row.tags),
    createdAt: row.created_at,
    durationSeconds: row.duration_seconds,
    likes: Number(row.likes),
    saves: Number(row.saves),
    uses: Number(row.use_count),
    hidden: Number(row.hidden) === 1,
    liked: flags.liked.has(row.id),
    saved: flags.saved.has(row.id),
    mine: Boolean(viewerId && viewerId === row.user_id),
    videoUrl: row.output_file_id ? `/api/community/media/${row.id}` : null,
    author: {
      id: row.user_id,
      name: authorName(row.display_name),
      avatarUrl: row.avatar_file_id ? `/api/community/avatar/${row.user_id}` : null,
    },
  };
}

export async function templatesJson(rows: TemplateRow[], viewerId: string | null | undefined) {
  const flags = await viewerFlags(viewerId, rows.map((row) => row.id));
  return rows.map((row) => templateJson(row, viewerId, flags));
}
