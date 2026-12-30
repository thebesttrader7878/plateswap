export const NO_STORE = {
  "cache-control": "private, no-store",
};

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: NO_STORE });
}

export function friendlyError(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export function assertSameOriginMutation(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) return friendlyError("Please try that again from the app.", 403);
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return friendlyError("Please try that again from the app.", 403);
  return null;
}

export function requestOrigin(request: Request): string {
  const origin = request.headers.get("origin")?.trim();
  if (origin && origin !== "null") return origin.replace(/\/$/, "");
  const configured = process.env.APP_PUBLIC_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}
