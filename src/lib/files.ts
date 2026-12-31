import { sql } from "./db";
import { newId, storageKey } from "./ids";
import { deleteObject, getObject, putObject, putObjectFromFile } from "./storage";

export type StoredFile = {
  id: string;
  user_id: string;
  storage_key: string;
  kind: string;
  content_type: string;
  byte_size: number;
  duration_seconds: number | null;
};

export async function saveFile(input: {
  userId: string;
  kind: string;
  contentType: string;
  bytes: Buffer;
  durationSeconds?: number | null;
}): Promise<{ id: string; durationSeconds: number | null }> {
  const id = newId();
  const key = storageKey(input.userId, id);
  await putObject(key, input.bytes, input.contentType);
  await sql(
    `insert into files (id, user_id, storage_key, kind, content_type, byte_size, duration_seconds)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [id, input.userId, key, input.kind, input.contentType, input.bytes.length, input.durationSeconds ?? null],
  );
  return { id, durationSeconds: input.durationSeconds ?? null };
}

export async function saveFileFromPath(input: {
  userId: string;
  kind: string;
  contentType: string;
  filePath: string;
  durationSeconds?: number | null;
}): Promise<{ id: string; durationSeconds: number | null }> {
  const id = newId();
  const key = storageKey(input.userId, id);
  const size = await putObjectFromFile(key, input.filePath, input.contentType);
  await sql(
    "insert into files (id, user_id, storage_key, kind, content_type, byte_size, duration_seconds) values ($1, $2, $3, $4, $5, $6, $7)",
    [id, input.userId, key, input.kind, input.contentType, size, input.durationSeconds ?? null],
  );
  return { id, durationSeconds: input.durationSeconds ?? null };
}

export async function getOwnedFile(userId: string, fileId: string): Promise<(StoredFile & { bytes: Buffer }) | null> {
  const rows = await sql<StoredFile>(
    `select id, user_id, storage_key, kind, content_type, byte_size, duration_seconds
     from files where id = $1 and user_id = $2`,
    [fileId, userId],
  );
  return withBytes(rows[0]);
}

export async function getFileMeta(fileId: string): Promise<StoredFile | null> {
  const rows = await sql<StoredFile>(
    `select id, user_id, storage_key, kind, content_type, byte_size, duration_seconds
     from files where id = $1`,
    [fileId],
  );
  return rows[0] ?? null;
}

export async function readFileBytes(file: StoredFile): Promise<Buffer | null> {
  const object = await getObject(file.storage_key);
  return object?.bytes ?? null;
}

export async function deleteOwnedFiles(userId: string, fileIds: string[]): Promise<void> {
  const ids = [...new Set(fileIds.filter(Boolean))];
  if (ids.length === 0) return;
  const rows = await sql<StoredFile>(
    `select id, user_id, storage_key, kind, content_type, byte_size, duration_seconds
     from files where user_id = $1 and id in (${ids.map((_, index) => `$${index + 2}`).join(", ")})`,
    [userId, ...ids],
  );
  for (const row of rows) {
    await deleteObject(row.storage_key);
  }
  const placeholders = ids.map((_, index) => `$${index + 2}`).join(", ");
  await sql(`delete from files where user_id = $1 and id in (${placeholders})`, [userId, ...ids]);
}

async function withBytes(row: StoredFile | undefined): Promise<(StoredFile & { bytes: Buffer }) | null> {
  if (!row) return null;
  const bytes = await readFileBytes(row);
  if (!bytes) return null;
  return { ...row, bytes };
}
