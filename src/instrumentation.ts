export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { tickQueue } = await import("./lib/queue");
  const loop = () => {
    tickQueue().catch(() => undefined);
  };
  loop();
  setInterval(loop, 5000);
}
