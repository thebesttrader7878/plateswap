import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getOwnedFile } from "@/lib/files";
import { assertSameOriginMutation, json } from "@/lib/http";
import { signedFilePath } from "@/lib/signed-urls";

export const dynamic = "force-dynamic";

type DraftRow = {
  step: number;
  video_file_id: string | null;
  dish_file_id: string | null;
  background_file_id: string | null;
  rights_confirmed: number;
  note: string | null;
  updated_at: string;
};

async function ownedId(userId: string, id: string | null, kind: string) {
  if (!id) return null;
  const file = await getOwnedFile(userId, id).catch(() => null);
  return file && file.kind === kind ? id : null;
}

async function slot(id: string | null) {
  if (!id) return null;
  const rows = await sql<{ duration_seconds: number | null }>("select duration_seconds from files where id = $1", [id]);
  return { id, url: await signedFilePath(id, "user"), durationSeconds: rows[0]?.duration_seconds ?? null };
}

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const rows = await sql<DraftRow>("select * from reel_drafts where user_id = $1", [user.id]);
  const row = rows[0];
  if (!row) return json({ draft: null });
  const video = await ownedId(user.id, row.video_file_id, "video");
  const dish = await ownedId(user.id, row.dish_file_id, "dish");
  const background = await ownedId(user.id, row.background_file_id, "background");
  if (!video && !dish && !background) return json({ draft: null });
  return json({
    draft: {
      step: Math.min(3, Math.max(1, Number(row.step) || 1)),
      video: await slot(video),
      dish: await slot(dish),
      background: await slot(background),
      rightsConfirmed: Boolean(row.rights_confirmed),
      note: row.note ?? "",
      updatedAt: row.updated_at,
    },
  });
}

export async function PUT(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => ({}))) as {
    step?: number;
    videoFileId?: string | null;
    dishFileId?: string | null;
    backgroundFileId?: string | null;
    rightsConfirmed?: boolean;
    note?: string;
  };
  const video = await ownedId(user.id, body.videoFileId ?? null, "video");
  const dish = await ownedId(user.id, body.dishFileId ?? null, "dish");
  const background = await ownedId(user.id, body.backgroundFileId ?? null, "background");
  if (!video && !dish && !background) {
    await sql("delete from reel_drafts where user_id = $1", [user.id]);
    return json({ ok: true, draft: null });
  }
  const step = Math.min(3, Math.max(1, Math.round(Number(body.step) || 1)));
  const note = String(body.note ?? "").slice(0, 300);
  await sql(
    `insert into reel_drafts (user_id, step, video_file_id, dish_file_id, background_file_id, rights_confirmed, note, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, current_timestamp)
     on conflict (user_id) do update set step = excluded.step, video_file_id = excluded.video_file_id,
       dish_file_id = excluded.dish_file_id, background_file_id = excluded.background_file_id,
       rights_confirmed = excluded.rights_confirmed, note = excluded.note, updated_at = current_timestamp`,
    [user.id, step, video, dish, background, body.rightsConfirmed ? 1 : 0, note],
  );
  return json({ ok: true });
}

export async function DELETE(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  await sql("delete from reel_drafts where user_id = $1", [user.id]);
  return json({ ok: true });
}
