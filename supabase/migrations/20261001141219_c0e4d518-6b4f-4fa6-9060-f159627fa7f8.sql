create table public.profiles (
  id uuid primary key,
  email text, full_name text, avatar_url text,
  preferred_language text not null default 'en', timezone text default 'UTC',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile select" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  name text not null, broker text, account_type text not null default 'Personal',
  currency text not null default 'USD', starting_balance numeric not null default 0,
  current_balance numeric not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  account_id uuid references public.accounts(id) on delete set null,
  symbol text not null, market text, direction text not null default 'Long',
  entry_price numeric, exit_price numeric, stop_loss numeric, take_profit numeric,
  quantity numeric, risk_amount numeric, reward_amount numeric, risk_reward_ratio numeric,
  pnl numeric not null default 0, pnl_percentage numeric, outcome text,
  setup text, timeframe text, session text, tags text[] not null default '{}',
  trade_date date not null default current_date, entry_time time, exit_time time,
  notes text, emotions text, mistakes text, lessons text, screenshot_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.daily_journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  journal_date date not null default current_date,
  market_outlook text, goals text, emotional_state text, market_conditions text,
  mistakes text, lessons text, daily_pnl numeric default 0, confidence_level int default 5, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  title text not null default 'Untitled', content text default '', category text default 'Rules',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['accounts','trades','daily_journals','notes'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own select" on public.%I for select to authenticated using (auth.uid() = user_id)', t);
    execute format('create policy "own insert" on public.%I for insert to authenticated with check (auth.uid() = user_id)', t);
    execute format('create policy "own update" on public.%I for update to authenticated using (auth.uid() = user_id)', t);
    execute format('create policy "own delete" on public.%I for delete to authenticated using (auth.uid() = user_id)', t);
    execute format('create index on public.%I (user_id)', t);
  end loop;
end $$;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.raw_user_meta_data->>'avatar_url');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','accounts','trades','daily_journals','notes'] loop
    execute format('create trigger touch_%s before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;