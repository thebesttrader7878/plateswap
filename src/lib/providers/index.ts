import { demoProvider } from "./demo";
import { metaProvider } from "./meta";
import type { ProviderCredentials, VideoProvider } from "./types";

export function platformMetaKey(): string {
  return process.env.META_MUSE_API_KEY?.trim() ?? "";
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
