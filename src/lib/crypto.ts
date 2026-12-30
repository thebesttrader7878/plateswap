import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function appSecret(): Promise<string> {
  const rows = await sql<{ value: string }>("select value from app_settings where name = $1", ["app_secret"]);
  if (rows[0]?.value) return rows[0].value;
  const value = randomBytes(32).toString("hex");
  await sql(
    "insert into app_settings (name, value) values ($1, $2) on conflict (name) do nothing",
    ["app_secret", value],
  );
  const again = await sql<{ value: string }>("select value from app_settings where name = $1", ["app_secret"]);
  return again[0]?.value ?? value;
}

export async function signPayload(payload: string): Promise<string> {
  const secret = await appSecret();
  return createHmac("sha256", secret).update(payload).digest("base64url");
}
