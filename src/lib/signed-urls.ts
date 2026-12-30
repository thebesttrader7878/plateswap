import { PROVIDER_URL_TTL_SECONDS, USER_URL_TTL_SECONDS } from "../../config/limits";
import { safeEqual, signPayload } from "./crypto";

export type UrlPurpose = "user" | "provider";

export async function signedFilePath(fileId: string, purpose: UrlPurpose, ttlSeconds?: number): Promise<string> {
  const ttl = ttlSeconds ?? (purpose === "user" ? USER_URL_TTL_SECONDS : PROVIDER_URL_TTL_SECONDS);
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const sig = await signPayload(`${purpose}:${fileId}:${exp}`);
  const base = purpose === "user" ? `/api/files/${fileId}` : `/api/provider-input/${fileId}`;
  return `${base}?exp=${exp}&sig=${encodeURIComponent(sig)}`;
}

export async function verifySignedFile(
  fileId: string,
  purpose: UrlPurpose,
  expRaw: string | null,
  sigRaw: string | null,
): Promise<boolean> {
  if (!expRaw || !sigRaw) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = await signPayload(`${purpose}:${fileId}:${exp}`);
  return safeEqual(expected, sigRaw);
}
