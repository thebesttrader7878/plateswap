import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { adminEmail } from "../../config/limits";
import { sha256 } from "./crypto";
import { sql } from "./db";
import { newId } from "./ids";
import { sqlSessionActive } from "./time";

export const SESSION_COOKIE = "plateswap_session";
const SESSION_DAYS = 30;

export type User = {
  id: string;
  email: string;
  monthly_allowance: number;
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function createSession(userId: string): Promise<string> {
  const token = newId() + newId();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await sql(
    "insert into sessions (id, user_id, token_hash, expires_at) values ($1, $2, $3, $4)",
    [newId(), userId, sha256(token), expires.toISOString()],
  );
  return token;
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await sql("delete from sessions where token_hash = $1", [sha256(token)]);
}

export async function userFromToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const rows = await sql<User>(
    `select u.id, u.email, u.monthly_allowance
     from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1 and ${sqlSessionActive()}`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export function readSessionToken(request: Request): string | undefined {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)plateswap_session=([^;]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

export async function requireUser(request: Request): Promise<User | Response> {
  const user = await userFromToken(readSessionToken(request));
  if (!user) {
    return Response.json({ error: "Please sign in." }, { status: 401, headers: { "cache-control": "private, no-store" } });
  }
  return user;
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  return userFromToken(jar.get(SESSION_COOKIE)?.value);
}

export function isAdmin(user: User): boolean {
  const email = adminEmail();
  return email !== "" && user.email === email;
}

export function sessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${secure}`;
}

export function clearSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
