-- Additive migration: one free reel per account, device, and IP.
create table if not exists free_reel_claims (
  reel_id text primary key,
  user_id text not null,
  device_id text,
  ip_hash text,
  released integer not null default 0,
  created_at text not null default (datetime('now'))
);
create index if not exists free_reel_claims_user_idx on free_reel_claims(user_id);
create index if not exists free_reel_claims_device_idx on free_reel_claims(device_id);
create index if not exists free_reel_claims_ip_idx on free_reel_claims(ip_hash);
