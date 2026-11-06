-- ==============================================================================
-- DFX TRADING JOURNAL - MASTER DATABASE SCHEMA & SECURITY SETUP
-- Compatible with Supabase PostgreSQL, PostgREST, and Row Level Security (RLS)
-- Idempotent script: Safe to run in Supabase SQL Editor multiple times.
-- ==============================================================================

-- 1. EXTENSIONS
create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";

-- 2. SCHEMAS & PERMISSIONS
grant usage on schema public to anon, authenticated, service_role;

-- 3. PROFILES TABLE
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  preferred_language text not null default 'en',
  timezone text default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

drop policy if exists "own profile select" on public.profiles;
create policy "own profile select" on public.profiles for select to authenticated using (auth.uid() = id);

drop policy if exists "own profile insert" on public.profiles;
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);

drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

-- 4. ACCOUNTS TABLE
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  broker text,
  account_type text not null default 'Personal',
  currency text not null default 'USD',
  starting_balance numeric not null default 0,
  current_balance numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. TRADES TABLE
create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  symbol text not null,
  market text,
  direction text not null default 'Long',
  entry_price numeric,
  exit_price numeric,
  stop_loss numeric,
  take_profit numeric,
  quantity numeric,
  risk_amount numeric,
  reward_amount numeric,
  risk_reward_ratio numeric,
  pnl numeric not null default 0,
  pnl_percentage numeric,
  outcome text,
  setup text,
  timeframe text,
  session text,
  tags text[] not null default '{}',
  trade_date date not null default current_date,
  entry_time time,
  exit_time time,
  notes text,
  emotions text,
  mistakes text,
  lessons text,
  screenshot_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. DAILY JOURNALS TABLE
create table if not exists public.daily_journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  journal_date date not null default current_date,
  market_outlook text,
  goals text,
  emotional_state text,
  market_conditions text,
  mistakes text,
  lessons text,
  daily_pnl numeric default 0,
  confidence_level int default 5,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. NOTES TABLE
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'Untitled',
  content text default '',
  category text default 'Rules',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. SECURITY & RLS FOR USER TABLES
do $$
declare
  t text;
begin
  foreach t in array array['accounts', 'trades', 'daily_journals', 'notes'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists "own select" on public.%I', t);
    execute format('create policy "own select" on public.%I for select to authenticated using (auth.uid() = user_id)', t);

    execute format('drop policy if exists "own insert" on public.%I', t);
    execute format('create policy "own insert" on public.%I for insert to authenticated with check (auth.uid() = user_id)', t);

    execute format('drop policy if exists "own update" on public.%I', t);
    execute format('create policy "own update" on public.%I for update to authenticated using (auth.uid() = user_id)', t);

    execute format('drop policy if exists "own delete" on public.%I', t);
    execute format('create policy "own delete" on public.%I for delete to authenticated using (auth.uid() = user_id)', t);
  end loop;
end $$;

-- 9. PERFORMANCE INDEXES
create index if not exists idx_accounts_user_id on public.accounts(user_id);
create index if not exists idx_trades_user_id on public.trades(user_id);
create index if not exists idx_trades_account_id on public.trades(account_id);
create index if not exists idx_trades_trade_date on public.trades(trade_date desc);
create index if not exists idx_daily_journals_user_id on public.daily_journals(user_id);
create index if not exists idx_daily_journals_journal_date on public.daily_journals(journal_date desc);
create index if not exists idx_notes_user_id on public.notes(user_id);

-- 10. TOUCH UPDATED_AT TRIGGER
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'accounts', 'trades', 'daily_journals', 'notes'] loop
    execute format('drop trigger if exists touch_%s on public.%I', t, t);
    execute format('create trigger touch_%s before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- 11. AUTH USER PROFILE CREATION TRIGGER
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    updated_at = now();
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 12. STORAGE BUCKET & STORAGE RLS POLICIES
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trade-screenshots',
  'trade-screenshots',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'image/gif', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "own screenshots select" on storage.objects;
create policy "own screenshots select" on storage.objects for select to authenticated
  using (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own screenshots insert" on storage.objects;
create policy "own screenshots insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own screenshots update" on storage.objects;
create policy "own screenshots update" on storage.objects for update to authenticated
  using (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own screenshots delete" on storage.objects;
create policy "own screenshots delete" on storage.objects for delete to authenticated
  using (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);
