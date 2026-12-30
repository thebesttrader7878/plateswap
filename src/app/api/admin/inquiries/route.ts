import { isAdmin, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { friendlyError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isAdmin(user)) return friendlyError("Not found.", 404);
  const rows = await sql(
    "select id, name, business, email, reels_per_month, note, emailed, created_at from business_inquiries order by created_at desc limit 500",
  );
  return json({ inquiries: rows });
}
