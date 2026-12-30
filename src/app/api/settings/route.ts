import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  email: string;
  display_name: string | null;
  bio: string | null;
  avatar_file_id: string | null;
  notify_reel_ready: number;
  notify_community: number;
  default_note: string | null;
  plan: string | null;
  created_at: string;
};

export async function loadSettings(userId: string) {
  const rows = await sql<Row>(
    `select id, email, display_name, bio, avatar_file_id, notify_reel_ready, notify_community, default_note, plan, created_at
     from users where id = $1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name ?? "",
    bio: row.bio ?? "",
    avatarUrl: row.avatar_file_id ? `/api/community/avatar/${row.id}?v=${row.avatar_file_id.slice(0, 8)}` : null,
    notifyReelReady: Number(row.notify_reel_ready) === 1,
    notifyCommunity: Number(row.notify_community) === 1,
    defaultNote: row.default_note ?? "",
    plan: row.plan || "free",
    createdAt: row.created_at,
  };
}

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const settings = await loadSettings(user.id);
  if (!settings) return friendlyError("Not found.", 404);
  return json(settings);
}

export async function PATCH(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => null)) as {
    displayName?: string;
    bio?: string;
    notifyReelReady?: boolean;
    notifyCommunity?: boolean;
    defaultNote?: string;
  } | null;
  if (!body) return friendlyError("Nothing to save.");
  const current = await loadSettings(user.id);
  if (!current) return friendlyError("Not found.", 404);
  const displayName = body.displayName === undefined ? current.displayName : String(body.displayName).trim().slice(0, 40);
  const bio = body.bio === undefined ? current.bio : String(body.bio).trim().slice(0, 280);
  const defaultNote = body.defaultNote === undefined ? current.defaultNote : String(body.defaultNote).trim().slice(0, 300);
  const notifyReelReady = body.notifyReelReady === undefined ? current.notifyReelReady : Boolean(body.notifyReelReady);
  const notifyCommunity = body.notifyCommunity === undefined ? current.notifyCommunity : Boolean(body.notifyCommunity);
  await sql(
    `update users set display_name = $1, bio = $2, default_note = $3, notify_reel_ready = $4, notify_community = $5 where id = $6`,
    [displayName || null, bio || null, defaultNote || null, notifyReelReady ? 1 : 0, notifyCommunity ? 1 : 0, user.id],
  );
  return json(await loadSettings(user.id));
}
