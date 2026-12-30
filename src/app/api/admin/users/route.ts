import { isAdmin, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { friendlyError, json } from "@/lib/http";
import { sqlMonthStart } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isAdmin(user)) return friendlyError("Not found.", 404);
  const rows = await sql<{
    id: string;
    email: string;
    monthly_allowance: number;
    used: number | string;
  }>(
    `select u.id, u.email, u.monthly_allowance,
            (select count(*) from reels r
             where r.user_id = u.id
               and r.status in ('queued', 'running', 'submitting', 'completed')
               and r.created_at >= ${sqlMonthStart()}) as used
     from users u
     order by u.created_at desc`,
  );
  return json({ users: rows });
}
