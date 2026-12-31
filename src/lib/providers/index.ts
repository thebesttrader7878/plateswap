import { demoProvider } from "./demo";
import { metaProvider } from "./meta";
import type { ProviderCredentials, VideoProvider } from "./types";

export type KeyCleanup = {
  key: string;
  rawLength: number;
  removedWhitespace: number;
  removedInvisible: number;
  removedQuotes: boolean;
  removedBearerPrefix: boolean;
  remainingNonAscii: number;
};

/**
 * Cleans a pasted API key. Copy and paste often adds quotes, a "Bearer " prefix, line breaks,
 * zero-width characters, or smart quotes. A line break or non-Latin character makes fetch throw
 * before any request is sent, so Meta would never see the call.
 */
export function cleanApiKey(raw: string | undefined): KeyCleanup {
  const original = raw ?? "";
  let key = original.trim();
  let removedQuotes = false;
  const quoted = /^(["'“”‘’])([\s\S]*)\1$/.exec(key);
  if (quoted) {
    key = quoted[2].trim();
    removedQuotes = true;
  }
  let removedBearerPrefix = false;
  if (/^bearer\s+/i.test(key)) {
    key = key.replace(/^bearer\s+/i, "");
    removedBearerPrefix = true;
  }
  const beforeInvisible = key.length;
  key = key.replace(/[\u200b-\u200f\u2060\ufeff]/g, "");
  const removedInvisible = beforeInvisible - key.length;
  const beforeWs = key.length;
  key = key.replace(/\s+/g, "");
  const removedWhitespace = beforeWs - key.length;
  // leftover wrapping quotes after whitespace removal, e.g. "key" with a trailing newline already trimmed
  // Drop any stray quote characters left at either end (an unmatched quote, or quotes around a newline).
  const stripped = key.replace(/^["'“”‘’]+/, "").replace(/["'“”‘’]+$/, "");
  if (stripped !== key) {
    key = stripped;
    removedQuotes = true;
  }
  const remainingNonAscii = [...key].filter((ch) => ch.charCodeAt(0) > 126 || ch.charCodeAt(0) < 33).length;
  return {
    key,
    rawLength: original.length,
    removedWhitespace,
    removedInvisible,
    removedQuotes,
    removedBearerPrefix,
    remainingNonAscii,
  };
}

export function platformMetaKeyInfo(): KeyCleanup {
  return cleanApiKey(process.env.META_MUSE_API_KEY);
}

export function platformMetaKey(): string {
  return platformMetaKeyInfo().key;
}

export function isDemoMode(): boolean {
  return platformMetaKey() === "";
}

/** Swap this function later if another video provider is added. */
export function activeProvider(): VideoProvider {
  return isDemoMode() ? demoProvider : metaProvider;
}

export function activeCredentials(): ProviderCredentials {
  return { apiKey: platformMetaKey(), source: "platform" };
}
