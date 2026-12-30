import { clearSessionCookie, requireUser, verifyPassword } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deleteOwnedFiles } from "@/lib/files";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = (await request.json().catch(() => null)) as { password?: string } | null;
  const rows = await sql<{ password_hash: string }>("select password_hash from users where id = $1", [user.id]);
  if (!rows[0] || !(await verifyPassword(body?.password ?? "", rows[0].password_hash))) {
    return friendlyError("Your password is not right.", 403);
  }
  // Reels point at files without cascade, so remove the user's reels before their files.
  const owned = await sql<{ id: string }>("select id from files where user_id = $1", [user.id]);
  await sql("delete from reels where user_id = $1", [user.id]);
  await deleteOwnedFiles(user.id, owned.map((file) => file.id));
  await sql("delete from users where id = $1", [user.id]);
  const response = json({ ok: true });
  response.headers.set("set-cookie", clearSessionCookie());
  return response;
}
