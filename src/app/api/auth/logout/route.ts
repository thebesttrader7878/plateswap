import { clearSessionCookie, destroySession, readSessionToken } from "@/lib/auth";
import { assertSameOriginMutation, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  await destroySession(readSessionToken(request));
  const response = json({ ok: true });
  response.headers.set("set-cookie", clearSessionCookie());
  return response;
}
