import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getOwnedFile } from "@/lib/files";
import { assertSameOriginMutation, friendlyError, json, requestOrigin } from "@/lib/http";
import { newId } from "@/lib/ids";
import { tickQueue } from "@/lib/queue";
import { signedFilePath } from "@/lib/signed-urls";
import {
  deviceCookie,
  freeStatus,
  ipHashFor,
  newDeviceId,
  readDeviceId,
  recordFreeClaim,
  withFreeLock,
} from "@/lib/free-limit";
import { usageFor } from "@/lib/usage";
import { clampDuration } from "@/lib/video";
import { clipLimitForPlan } from "../../../../config/limits";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  await tickQueue();
  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const q = url.searchParams.get("q")?.trim().toLowerCase() || "";
  const sort = url.searchParams.get("sort") || "newest";
  const orderBy =
    sort === "oldest" ? "r.created_at asc" : sort === "title" ? "lower(coalesce(r.title, r.note, '')) asc, r.created_at desc" : "r.created_at desc";
  const where = ["r.user_id = $1"];
  const params: unknown[] = [user.id];
  if (category === "none") {
    where.push("r.category_id is null");
  } else if (category) {
    params.push(category);
    where.push(`r.category_id = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const n = `$${params.length}`;
    where.push(`(lower(coalesce(r.title, '')) like ${n} or lower(coalesce(r.note, '')) like ${n})`);
  }
  const rows = await sql<{
    id: string;
    status: string;
    duration_seconds: number;
    output_file_id: string | null;
    created_at: string;
    error_message: string | null;
    note: string | null;
    title: string | null;
    category_id: string | null;
    category_name: string | null;
    template_id: string | null;
  }>(
    `select r.id, r.status, r.duration_seconds, r.output_file_id, r.created_at, r.error_message, r.note, r.title,
            r.category_id, c.name as category_name, s.id as template_id
     from reels r
     left join categories c on c.id = r.category_id and c.user_id = r.user_id
     left join shared_templates s on s.reel_id = r.id
     where ${where.join(" and ")} order by ${orderBy}`,
    params,
  );
  const reels = [];
  for (const row of rows) {
    reels.push({
      id: row.id,
      status: row.status,
      durationSeconds: row.duration_seconds,
      createdAt: row.created_at,
      error: row.error_message,
      note: row.note,
      title: row.title,
      categoryId: row.category_id,
      categoryName: row.category_name,
      shared: Boolean(row.template_id),
      templateId: row.template_id,
      previewUrl: row.output_file_id ? await signedFilePath(row.output_file_id, "user") : null,
    });
  }
  return json({ reels });
}

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => null)) as {
    videoFileId?: string;
    dishFileId?: string;
    backgroundFileId?: string;
    note?: string;
    rightsConfirmed?: boolean;
  } | null;
  if (!body?.rightsConfirmed) return friendlyError("Please confirm you have the rights to use that clip.");
  const video = body.videoFileId ? await getOwnedFile(user.id, body.videoFileId) : null;
  const dish = body.dishFileId ? await getOwnedFile(user.id, body.dishFileId) : null;
  const background = body.backgroundFileId ? await getOwnedFile(user.id, body.backgroundFileId) : null;
  if (!video || video.kind !== "video" || !dish || dish.kind !== "dish" || !background || background.kind !== "background") {
    return friendlyError("Please add the clip and both photos again.");
  }
  const deviceId = readDeviceId(request) ?? newDeviceId();
  const ipHash = await ipHashFor(request);
  const started = await withFreeLock(async () => {
    const free = await usageFor(user.id, deviceId, ipHash);
    if (free.remaining <= 0) return { blocked: free.plan };
    const reelId = newId();
    await sql(
      `insert into reels (
        id, user_id, status, note, duration_seconds, video_file_id, dish_file_id, background_file_id,
        submission_key, public_origin
      ) values ($1, $2, 'queued', $3, $4, $5, $6, $7, $8, $9)`,
      [
        reelId,
        user.id,
        body.note?.trim() || null,
        clampDuration(video.duration_seconds ?? 8, clipLimitForPlan(free.plan)),
        video.id,
        dish.id,
        background.id,
        newId(),
        requestOrigin(request),
      ],
    );
    if (free.plan === "free") await recordFreeClaim(reelId, user.id, deviceId, ipHash);
    return { id: reelId };
  });
  if (!started || "blocked" in started) {
    const paid = started && started.blocked !== "free";
    const blocked = json(
      {
        error: paid
          ? "You have used this month's reels. Upgrade to make more."
          : "Your free reel is used. Choose a plan to make more reels.",
        paywall: true,
      },
      402,
    );
    blocked.headers.append("set-cookie", deviceCookie(deviceId));
    return blocked;
  }
  const id = started.id;
  await sql("delete from reel_drafts where user_id = $1", [user.id]);
  await tickQueue();
  const response = json({ id });
  response.headers.append("set-cookie", deviceCookie(deviceId));
  return response;
}
