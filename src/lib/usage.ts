import { sql } from "./db";
import { sqlMonthStart } from "./time";

export async function reelsUsedThisMonth(userId: string): Promise<number> {
  const rows = await sql<{ count: string }>(
    `select count(*) as count
     from reels
     where user_id = $1
       and status in ('queued', 'submitting', 'running', 'completed')
       and created_at >= ${sqlMonthStart()}`,
    [userId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function allowanceFor(userId: string): Promise<{ used: number; allowance: number; remaining: number }> {
  const users = await sql<{ monthly_allowance: number }>(
    "select monthly_allowance from users where id = $1",
    [userId],
  );
  const allowance = users[0]?.monthly_allowance ?? 0;
  const used = await reelsUsedThisMonth(userId);
  return { used, allowance, remaining: Math.max(0, allowance - used) };
}
