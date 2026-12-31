export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { tickQueue } = await import("./lib/queue");
  const { isDemoMode } = await import("./lib/providers");
  const { platformMetaKeyInfo } = await import("./lib/providers");
  const keyInfo = platformMetaKeyInfo();
  console.log(
    "[reel-generation] worker started " +
      JSON.stringify({
        provider: isDemoMode() ? "demo (no META_MUSE_API_KEY)" : "meta",
        keySet: keyInfo.key !== "",
        keyLength: keyInfo.key.length,
        removedWhitespace: keyInfo.removedWhitespace,
        removedInvisible: keyInfo.removedInvisible,
        removedQuotes: keyInfo.removedQuotes,
        removedBearerPrefix: keyInfo.removedBearerPrefix,
        remainingNonAscii: keyInfo.remainingNonAscii,
      }),
  );
  const loop = () => {
    tickQueue().catch((error) => {
      const e = error instanceof Error ? error : null;
      console.error(
        "[reel-generation] queue tick error " +
          JSON.stringify({ stage: "tick", errorClass: e ? e.name || "Error" : typeof error, message: e ? e.message : String(error) }),
      );
    });
  };
  loop();
  setInterval(loop, 5000);
}
