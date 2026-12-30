import { randomBytes } from "node:crypto";

export function newId(): string {
  return randomBytes(24).toString("base64url");
}

export function isSafeId(value: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(value);
}

export function storageKey(userId: string, fileId: string): string {
  return `users/${userId}/files/${fileId}`;
}
