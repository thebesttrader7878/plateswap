-- Additive migration: Stripe subscriptions and Business inquiries.
alter table users add column if not exists stripe_customer_id text;
alter table users add column if not exists stripe_subscription_id text;
alter table users add column if not exists subscription_status text;

create table if not exists business_inquiries (
  id text primary key,
  user_id text,
  name text not null,
  business text not null,
  email text not null,
  reels_per_month text,
  note text,
  emailed integer not null default 0,
  created_at timestamptz not null default now()
);
