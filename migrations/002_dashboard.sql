-- Additive migration: dashboard categories, profile settings, community templates.
alter table users add column display_name text;
alter table users add column bio text;
alter table users add column avatar_file_id text;
alter table users add column notify_reel_ready integer not null default 1;
alter table users add column notify_community integer not null default 1;
alter table users add column default_note text;
alter table users add column plan text not null default 'free';

alter table reels add column title text;
alter table reels add column category_id text;

create table if not exists categories (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  name text not null,
  created_at text not null default (datetime('now'))
);
create index if not exists categories_user_id_idx on categories(user_id);
create unique index if not exists categories_user_name_idx on categories(user_id, lower(name));

create table if not exists shared_templates (
  id text primary key,
  reel_id text not null unique references reels(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  description text,
  tags text,
  hidden integer not null default 0,
  use_count integer not null default 0,
  created_at text not null default (datetime('now'))
);
create index if not exists shared_templates_user_id_idx on shared_templates(user_id);

create table if not exists template_likes (
  template_id text not null references shared_templates(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at text not null default (datetime('now')),
  primary key (template_id, user_id)
);

create table if not exists template_saves (
  template_id text not null references shared_templates(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at text not null default (datetime('now')),
  primary key (template_id, user_id)
);
