import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type Cache = {
  dbPool?: pg.Pool;
  sqlite?: DatabaseSync;
};

const cache = globalThis as unknown as Cache;

export function usingPostgres(): boolean {
  return databaseUrl !== "";
}

export function dataDir(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (usingPostgres()) {
    cache.dbPool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
      ssl: /localhost|127\.0\.0\.1/.test(databaseUrl) ? undefined : { rejectUnauthorized: false },
    });
    return (await cache.dbPool.query(text, params)).rows as T[];
  }
  const db = sqlite();
  const order: number[] = [];
  const converted = text.replace(/\$(\d+)/g, (_match, index) => {
    const position = Number(index);
    if (position < 1 || position > params.length) {
      throw new Error("SQL parameter is missing.");
    }
    order.push(position - 1);
    return "?";
  });
  const statement = db.prepare(converted);
  const values = order.map((index) => sqliteValue(params[index]));
  if (/^\s*select/i.test(text) || /\sreturning\s/i.test(text)) {
    return statement.all(...values) as T[];
  }
  statement.run(...values);
  return [];
}

function sqliteValue(value: unknown): SQLInputValue {
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value === undefined) return null;
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint" ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  throw new Error("Unsupported database value.");
}

function sqlite(): DatabaseSync {
  if (cache.sqlite) return cache.sqlite;
  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "plateswap.sqlite"));
  db.exec("pragma foreign_keys = on");
  db.exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set(
    db.prepare("select name from schema_migrations").all().map((row) => String((row as { name: string }).name)),
  );
  const migrationDir = path.join(process.cwd(), "migrations");
  const files = readdirSync(migrationDir)
    .filter((file) => file.endsWith(".sql") && !file.includes(".postgres."))
    .sort();
  for (const file of files) {
    if (done.has(file)) continue;
    db.exec(readFileSync(path.join(migrationDir, file), "utf8"));
    db.prepare("insert into schema_migrations (name) values (?)").run(file);
  }
  cache.sqlite = db;
  return db;
}
