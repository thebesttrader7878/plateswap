import { buildGenerationPrompt } from "../../config/generation-prompt";
import { estimateJobCostUsd, jobConcurrency, MAX_JOB_ATTEMPTS } from "../../config/limits";
import { sha256 } from "./crypto";
import { clampDuration } from "./video";
import { clipLimitForPlan } from "../../config/limits";
import { usageFor } from "./usage";

async function clipLimitForUser(userId: string): Promise<number> {
  const usage = await usageFor(userId, null, null);
  return clipLimitForPlan(usage.plan);
}
import { sql } from "./db";
import { getFileMeta, readFileBytes, saveFile } from "./files";
import { newId } from "./ids";
import { activeCredentials, activeProvider, isDemoMode } from "./providers";
import { ProviderError, describeError, logProvider, userFacingReason } from "./providers/meta";
import type { ProviderMedia } from "./providers/types";
import { signedFilePath } from "./signed-urls";
import { canSpend, recordSpend, refundSpend } from "./spend";
import { presignGet } from "./storage";
import { sqlAgo, sqlFromNowSeconds, sqlInSeconds, sqlNow } from "./time";

export type ReelRow = {
  id: string;
  user_id: string;
  status: string;
  note: string | null;
  duration_seconds: number;
  video_file_id: string;
  dish_file_id: string;
  background_file_id: string;
  output_file_id: string | null;
  provider: string | null;
  provider_job_id: string | null;
  submission_key: string;
  attempt: number;
  error_message: string | null;
  public_origin: string | null;
  next_attempt_at: string | null;
  spend_recorded: boolean | number;
  created_at: string;
};

const META_RPM = 20;
let ticking = false;

export async function tickQueue(): Promise<void> {
  if (ticking) return;
  ticking = true;
  try {
    await recoverInterrupted();
    await pollRunning();
    await startQueued();
  } finally {
    ticking = false;
  }
}

async function recoverInterrupted(): Promise<void> {
  await sql(
    `update reels
     set status = 'queued', updated_at = ${sqlNow()}
     where status = 'submitting' and provider_job_id is null and updated_at < ${sqlAgo("2 minutes")}`,
  );
}

async function pollRunning(): Promise<void> {
  const running = await sql<ReelRow>("select * from reels where status = 'running' order by started_at asc");
  const provider = activeProvider();
  const credentials = activeCredentials();
  for (const reel of running) {
    if (!reel.provider_job_id) {
      await sql(`update reels set status = 'queued', updated_at = ${sqlNow()} where id = $1`, [reel.id]);
      continue;
    }
    try {
      const result = await provider.poll(reel.provider_job_id, credentials);
      if (result.status === "running") continue;
      if (result.status === "completed") {
        const bytes = await result.download();
        const saved = await saveFile({
          userId: reel.user_id,
          kind: "output",
          contentType: "video/mp4",
          bytes,
          durationSeconds: clampDuration(reel.duration_seconds, await clipLimitForUser(reel.user_id)),
        });
        await sql(
          `update reels
           set status = 'completed', output_file_id = $2, completed_at = ${sqlNow()}, updated_at = ${sqlNow()}, error_message = null
           where id = $1 and user_id = $3`,
          [reel.id, saved.id, reel.user_id],
        );
        continue;
      }
      await failOrRetry(
        reel,
        result.retryable,
        userFacingReason({ status: result.httpStatus, code: result.code, message: result.upstreamMessage || result.message }),
      );
    } catch (error) {
      const info = describeError(error, credentials.apiKey);
      logProvider("poll or save error", { reelId: reel.id, attempt: reel.attempt, stage: "poll-or-save", ...info });
      await failOrRetry(reel, true, userFacingReason({ message: info.message + " " + info.cause }));
    }
  }
}

async function startQueued(): Promise<void> {
  const demo = isDemoMode();
  const limit = jobConcurrency(demo);
  const running = await sql<{ count: number | string }>(
    "select count(*) as count from reels where status in ('running', 'submitting')",
  );
  let slots = limit - Number(running[0]?.count ?? 0);
  if (slots <= 0) return;

  const queued = await sql<ReelRow>(
    `select * from reels
     where status = 'queued' and (next_attempt_at is null or next_attempt_at <= ${sqlNow()})
     order by created_at asc`,
  );
  const provider = activeProvider();
  const credentials = activeCredentials();

  for (const reel of queued) {
    if (slots <= 0) break;
    if (!demo && !(await underRateLimit())) break;
    const cost = demo ? 0 : estimateJobCostUsd(clampDuration(reel.duration_seconds, await clipLimitForUser(reel.user_id)), clampDuration(reel.duration_seconds, await clipLimitForUser(reel.user_id)));
    if (!demo && !(await canSpend(cost))) {
      logSpendBlock(reel.id, cost);
      break;
    }

    const claimed = await sql<ReelRow>(
      `update reels set status = 'submitting', updated_at = ${sqlNow()}
       where id = $1 and status = 'queued' and provider_job_id is null
       returning *`,
      [reel.id],
    );
    if (!claimed[0]) continue;

    let stage = "prepare-inputs";
    try {
      const urls = await providerUrls(reel);
      const media = demo ? null : await providerMedia(reel);
      if (!demo) await noteProviderCall();
      stage = "provider-start";
      logProvider("submitting", {
        reelId: reel.id,
        attempt: reel.attempt,
        provider: provider.name,
        duration: reel.duration_seconds,
        estimatedCostUsd: cost,
        urlHost: safeHost(urls.video),
      });
      const started = await provider.start(
        {
          prompt: buildGenerationPrompt(reel.note),
          durationSeconds: clampDuration(reel.duration_seconds, await clipLimitForUser(reel.user_id)),
          videoUrl: urls.video,
          dishImageUrl: urls.dish,
          backgroundImageUrl: urls.background,
          safetyId: sha256(reel.user_id),
          ...(media ? { video: media.video, dish: media.dish, background: media.background } : {}),
        },
        credentials,
      );
      if (!demo && !reel.spend_recorded) {
        await recordSpend(reel.id, reel.user_id, cost);
      }
      logProvider("submitted", { reelId: reel.id, provider: provider.name, jobId: started.jobId });
      await sql(
        `update reels
         set status = 'running', provider = $2, provider_job_id = $3, spend_recorded = $4,
             started_at = coalesce(started_at, ${sqlNow()}), updated_at = ${sqlNow()}, attempt = attempt + 1, next_attempt_at = null
         where id = $1`,
        [reel.id, provider.name, started.jobId, !demo],
      );
      slots -= 1;
    } catch (error) {
      if (error instanceof ProviderError && error.rateLimited) {
        const wait = String(Math.max(1, error.retryAfterSeconds) + Math.random());
        await sql(
          `update reels set status = 'queued', next_attempt_at = ${sqlFromNowSeconds("$2")}, updated_at = ${sqlNow()}
           where id = $1`,
          [reel.id, wait],
        );
        break;
      }
      const retryable = error instanceof ProviderError ? error.retryable : true;
      const info = describeError(error, credentials.apiKey);
      const message = info.message;
      const reason =
        error instanceof ProviderError
          ? userFacingReason({ status: error.status, code: error.code, message: error.message + " " + info.cause, stage: error.stage })
          : userFacingReason({ message: message + " " + info.cause });
      logProvider("submit failed", {
        reelId: reel.id,
        attempt: reel.attempt + 1,
        retryable,
        status: error instanceof ProviderError ? error.status : 0,
        code: error instanceof ProviderError ? error.code : "",
        stage: error instanceof ProviderError && error.stage ? error.stage : stage,
        ...info,
      });
      await sql(`update reels set attempt = attempt + 1, updated_at = ${sqlNow()} where id = $1`, [reel.id]);
      await failOrRetry({ ...reel, attempt: reel.attempt + 1 }, retryable, reason);
    }
  }
}

async function providerUrls(reel: ReelRow): Promise<{ video: string; dish: string; background: string }> {
  const origin = publicOrigin(reel.public_origin);
  return {
    video: await fileUrl(reel.video_file_id, origin),
    dish: await fileUrl(reel.dish_file_id, origin),
    background: await fileUrl(reel.background_file_id, origin),
  };
}

async function loadMedia(fileId: string): Promise<ProviderMedia> {
  const meta = await getFileMeta(fileId);
  if (!meta) throw new Error("Missing file");
  const bytes = await readFileBytes(meta);
  if (!bytes) throw new Error("Missing file");
  return { bytes, contentType: meta.content_type || "application/octet-stream" };
}

async function providerMedia(reel: ReelRow): Promise<{ video: ProviderMedia; dish: ProviderMedia; background: ProviderMedia }> {
  return {
    video: await loadMedia(reel.video_file_id),
    dish: await loadMedia(reel.dish_file_id),
    background: await loadMedia(reel.background_file_id),
  };
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

let lastSpendLog = 0;
function logSpendBlock(reelId: string, cost: number): void {
  const now = Date.now();
  if (now - lastSpendLog < 60_000) return;
  lastSpendLog = now;
  logProvider("waiting on daily spend cap", { reelId, estimatedCostUsd: cost });
}

async function fileUrl(fileId: string, origin: string): Promise<string> {
  const meta = await getFileMeta(fileId);
  if (!meta) throw new Error("Missing file");
  const presigned = await presignGet(meta.storage_key, 10 * 60);
  if (presigned) return presigned;
  const filePath = await signedFilePath(fileId, "provider");
  return `${origin}${filePath}`;
}

function publicOrigin(stored: string | null): string {
  return (
    process.env.APP_PUBLIC_URL?.trim() ||
    process.env.RENDER_EXTERNAL_URL?.trim() ||
    stored ||
    "http://127.0.0.1:3000"
  ).replace(/\/$/, "");
}

async function underRateLimit(): Promise<boolean> {
  const rows = await sql<{ count: number | string }>(
    `select count(*) as count from provider_calls where created_at > ${sqlAgo("1 minute")}`,
  );
  return Number(rows[0]?.count ?? 0) < META_RPM;
}

async function noteProviderCall(): Promise<void> {
  await sql("insert into provider_calls (id) values ($1)", [newId()]);
  await sql(`delete from provider_calls where created_at < ${sqlAgo("10 minutes")}`);
}

async function failOrRetry(reel: ReelRow, retryable: boolean, reason?: string): Promise<void> {
  if (retryable && reel.attempt < MAX_JOB_ATTEMPTS) {
    await refundSpend(reel.id);
    await sql(
      `update reels
       set status = 'queued', provider_job_id = null, spend_recorded = false, error_message = null,
           next_attempt_at = ${sqlInSeconds(5)}, updated_at = ${sqlNow()}
       where id = $1`,
      [reel.id],
    );
    return;
  }
  await refundSpend(reel.id);
  await sql(
    `update reels
     set status = 'failed', spend_recorded = false,
         error_message = $2, updated_at = ${sqlNow()}, completed_at = ${sqlNow()}
     where id = $1`,
    [reel.id, reason || "We could not finish that reel. Your free reel was not used."],
  );
}

export async function queuePosition(reel: ReelRow): Promise<number> {
  if (reel.status !== "queued" && reel.status !== "submitting") return 0;
  const rows = await sql<{ count: number | string }>(
    `select count(*) as count from reels
     where status in ('queued', 'submitting') and created_at < $1`,
    [reel.created_at],
  );
  return Number(rows[0]?.count ?? 0) + 1;
}
