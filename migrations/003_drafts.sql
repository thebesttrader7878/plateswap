-- Additive migration: per-user reel drafts and first-run onboarding flag.
alter table users add column onboarded integer not null default 1;

create table if not exists reel_drafts (
  user_id text primary key references users(id) on delete cascade,
  step integer not null default 1,
  video_file_id text,
  dish_file_id text,
  background_file_id text,
  rights_confirmed integer not null default 0,
  note text,
  updated_at text not null default (datetime('now'))
);
