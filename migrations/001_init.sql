-- SQLite schema used when DATABASE_URL is unset.
create table if not exists app_settings (
  name text primary key,
  value text not null
);

create table if not exists users (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  monthly_allowance integer not null default 3,
  created_at text not null default (datetime('now'))
);

create table if not exists sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at text not null,
  created_at text not null default (datetime('now'))
);

create table if not exists files (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  storage_key text not null unique,
  kind text not null,
  content_type text not null,
  byte_size integer not null,
  duration_seconds real,
  created_at text not null default (datetime('now'))
);

create index if not exists files_user_id_idx on files(user_id);

create table if not exists reels (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  status text not null,
  note text,
  duration_seconds integer not null,
  video_file_id text not null references files(id),
  dish_file_id text not null references files(id),
  background_file_id text not null references files(id),
  output_file_id text references files(id),
  provider text,
  provider_job_id text,
  submission_key text not null,
  attempt integer not null default 0,
  error_message text,
  public_origin text,
  next_attempt_at text,
  spend_recorded integer not null default 0,
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now')),
  started_at text,
  completed_at text
);

create index if not exists reels_user_id_idx on reels(user_id);
create index if not exists reels_status_idx on reels(status);

create table if not exists spend_ledger (
  id text primary key,
  reel_id text not null unique references reels(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  amount_usd real not null,
  day text not null,
  refunded integer not null default 0,
  created_at text not null default (datetime('now'))
);

create table if not exists provider_calls (
  id text primary key,
  created_at text not null default (datetime('now'))
);
