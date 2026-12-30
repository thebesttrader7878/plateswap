import { dailySpendCapUsd } from "../../config/limits";
import { sql } from "./db";
import { newId } from "./ids";
import { sqlToday } from "./time";

export async function spentTodayUsd(): Promise<number> {
  const rows = await sql<{ total: string }>(
    `select coalesce(sum(amount_usd), 0) as total
     from spend_ledger
     where day = ${sqlToday()} and refunded = false`,
  );
  return Number(rows[0]?.total ?? 0);
}

export async function canSpend(amountUsd: number): Promise<boolean> {
  if (amountUsd <= 0) return true;
  const spent = await spentTodayUsd();
  return spent + amountUsd <= dailySpendCapUsd();
}

export async function recordSpend(reelId: string, userId: string, amountUsd: number): Promise<void> {
  await sql(
    `insert into spend_ledger (id, reel_id, user_id, amount_usd, day)
     values ($1, $2, $3, $4, ${sqlToday()})`,
    [newId(), reelId, userId, amountUsd],
  );
}

export async function refundSpend(reelId: string): Promise<void> {
  await sql("update spend_ledger set refunded = true where reel_id = $1", [reelId]);
}
