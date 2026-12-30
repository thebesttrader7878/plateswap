function intEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

function floatEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** Platform defaults. Admin can change a single account's monthly allowance. */
export const DEFAULT_MONTHLY_ALLOWANCE = 3;

export const MIN_CLIP_SECONDS = 4;
/** Hard cap for any clip, in seconds. */
export const MAX_CLIP_SECONDS = 30;

/**
 * Longest reel each plan can make, in seconds. Free and Starter: 15s. Pro, Max, Business: 30s.
 * Change the numbers here only.
 */
export const CLIP_SECONDS_BY_PLAN = {
  free: 15,
  starter: 15,
  pro: 30,
  max: 30,
  business: 30,
} as const;

export function clipLimitForPlan(plan: string | null | undefined): number {
  const key = (plan ?? "free") as keyof typeof CLIP_SECONDS_BY_PLAN;
  return Math.min(MAX_CLIP_SECONDS, CLIP_SECONDS_BY_PLAN[key] ?? CLIP_SECONDS_BY_PLAN.free);
}

export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

export const USER_URL_TTL_SECONDS = 5 * 60;
export const PROVIDER_URL_TTL_SECONDS = 10 * 60;

export const DEMO_WAIT_MS = 6000;
export const MAX_JOB_ATTEMPTS = 2;

/** Meta bills $0.08 per input second and $0.08 per output second. */
export const PRICE_PER_SECOND_USD = 0.08;

export function metaConcurrency(): number {
  return Math.max(1, intEnv("META_CONCURRENCY", 4));
}

export function jobConcurrency(demoMode: boolean): number {
  return demoMode ? Math.max(1, intEnv("DEMO_CONCURRENCY", 8)) : metaConcurrency();
}

export function dailySpendCapUsd(): number {
  return floatEnv("DAILY_SPEND_CAP_USD", 10);
}

export function adminEmail(): string {
  return (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
}

export function estimateJobCostUsd(inputSeconds: number, outputSeconds: number): number {
  return Number(((inputSeconds + outputSeconds) * PRICE_PER_SECOND_USD).toFixed(4));
}
