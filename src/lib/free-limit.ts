import { createHmac, randomBytes } from "node:crypto";
import { appSecret } from "./crypto";
import { sql } from "./db";

/**
 * Each account gets exactly 1 free reel. The same limit is also tracked per
 * device (a long-lived cookie) and per IP, so signing up again from the same
 * phone or network does not unlock another free reel.
 * A reel that fails to generate does not use up the free reel.
 */
export const FREE_REELS = 1;
export const DEVICE_COOKIE = "plateswap_device";
const DEVICE_MAX_AGE = 60 * 60 * 24 * 365 * 2;

export type FreeStatus = {
  used: number;
  allowance: number;
  remaining: number;
  freeReelUsed: boolean;
  blockedBy: "account" | "device" | "network" | null;
};

export function readDeviceId(request: Request): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)plateswap_device=([a-f0-9]{32})/);
  return match?.[1] ?? null;
}

export function newDeviceId(): string {
  return randomBytes(16).toString("hex");
}

export function deviceCookie(deviceId: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${DEVICE_COOKIE}=${deviceId}; Path=/; Max-Age=${DEVICE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

/** Client IP as seen by the host proxy (Render appends the real client IP last). */
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  let ip = forwarded ? forwarded.split(",").map((p) => p.trim()).filter(Boolean).pop() ?? null : null;
  ip ??= request.headers.get("x-real-ip")?.trim() || null;
  if (!ip) return null;
  ip = ip.replace(/^::ffff:/, "");
  if (ip === "127.0.0.1" || ip === "::1" || ip === "localhost") return null;
  return ip;
}

export async function ipHashFor(request: Request): Promise<string | null> {
  const ip = clientIp(request);
  if (!ip) return null;
  const secret = await appSecret();
  return createHmac("sha256", secret).update(`ip:${ip}`).digest("hex");
}

async function syncReleased() {
  // Reels made before this limit existed still count for their account.
  await sql(
    `insert into free_reel_claims (reel_id, user_id)
     select r.id, r.user_id from reels r
     where r.status <> 'failed' and not exists (select 1 from free_reel_claims c where c.reel_id = r.id)
     on conflict (reel_id) do nothing`,
  );
  await sql(
    "update free_reel_claims set released = 1 where released = 0 and reel_id in (select id from reels where status = 'failed')",
  );
}

export async function freeStatus(userId: string, deviceId: string | null, ipHash: string | null): Promise<FreeStatus> {
  await syncReleased();
  const rows = await sql<{ user_id: string; device_id: string | null; ip_hash: string | null }>(
    `select user_id, device_id, ip_hash from free_reel_claims
     where released = 0 and (user_id = $1 or ($2 is not null and device_id = $2) or ($3 is not null and ip_hash = $3))`,
    [userId, deviceId, ipHash],
  );
  const own = rows.filter((r) => r.user_id === userId).length;
  let blockedBy: FreeStatus["blockedBy"] = null;
  if (own >= FREE_REELS) blockedBy = "account";
  else if (deviceId && rows.some((r) => r.device_id === deviceId)) blockedBy = "device";
  else if (ipHash && rows.some((r) => r.ip_hash === ipHash)) blockedBy = "network";
  return {
    used: Math.min(FREE_REELS, own),
    allowance: FREE_REELS,
    remaining: blockedBy ? 0 : FREE_REELS,
    freeReelUsed: Boolean(blockedBy),
    blockedBy,
  };
}

export async function recordFreeClaim(reelId: string, userId: string, deviceId: string | null, ipHash: string | null) {
  await sql(
    "insert into free_reel_claims (reel_id, user_id, device_id, ip_hash) values ($1, $2, $3, $4)",
    [reelId, userId, deviceId, ipHash],
  );
}

let chain: Promise<unknown> = Promise.resolve();
/** Runs generation starts one at a time so two quick taps cannot both pass the free check. */
export function withFreeLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}
