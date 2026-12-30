import { usingPostgres } from "./db";

export function sqlNow(): string {
  return usingPostgres() ? "now()" : "datetime('now')";
}

export function sqlToday(): string {
  return usingPostgres() ? "current_date" : "date('now')";
}

export function sqlMonthStart(): string {
  return usingPostgres() ? "date_trunc('month', now())" : "datetime('now', 'start of month')";
}

export function sqlAgo(amount: string): string {
  return usingPostgres() ? `now() - interval '${amount}'` : `datetime('now', '-${amount}')`;
}

export function sqlFromNowSeconds(param: string): string {
  return usingPostgres()
    ? `now() + (${param} || ' seconds')::interval`
    : `datetime('now', '+' || ${param} || ' seconds')`;
}

export function sqlInSeconds(seconds: number): string {
  return usingPostgres() ? `now() + interval '${seconds} seconds'` : `datetime('now', '+${seconds} seconds')`;
}

export function sqlSessionActive(): string {
  return usingPostgres() ? "s.expires_at > now()" : "datetime(s.expires_at) > datetime('now')";
}
