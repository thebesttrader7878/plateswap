import { sql } from "./db";
import { sqlMonthStart } from "./time";
import { activePaidPlan, subscriptionState } from "./billing";
import { paidPlan } from "./plans";
import { FREE_REELS, freeStatus, type FreeStatus } from "./free-limit";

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

export type Usage = {
  plan: string;
  used: number;
  allowance: number;
  remaining: number;
  freeReelUsed: boolean;
  blockedBy: FreeStatus["blockedBy"];
};

/** Paid plans get a monthly allowance. Everyone else gets 1 free reel total (per account, device, and IP). */
export async function usageFor(userId: string, deviceId: string | null, ipHash: string | null): Promise<Usage> {
  const state = await subscriptionState(userId);
  const paid = activePaidPlan(state);
  if (paid) {
    const plan = paidPlan(paid)!;
    const allowance = state && state.monthly_allowance > 0 ? state.monthly_allowance : plan.reels;
    const used = await reelsUsedThisMonth(userId);
    return { plan: paid, used, allowance, remaining: Math.max(0, allowance - used), freeReelUsed: false, blockedBy: null };
  }
  const free = await freeStatus(userId, deviceId, ipHash);
  return { plan: "free", used: free.used, allowance: FREE_REELS, remaining: free.remaining, freeReelUsed: free.freeReelUsed, blockedBy: free.blockedBy };
}

export async function allowanceFor(userId: string) {
  return usageFor(userId, null, null);
}
