-- DFX Trading Payouts Management Table & RLS Policies
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null default auth.uid(),
  prop_firm text not null,
  account_name text not null,
  account_size numeric default 100000,
  amount numeric not null,
  profit_split numeric not null default 80,
  payout_amount numeric not null,
  request_date date not null,
  payment_date date,
  status text not null default 'Pending',
  method text not null default 'Rise',
  reference text,
  notes text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Enable Row Level Security
alter table public.payouts enable row level security;

-- Policies for per-user access
create policy "Users can select own payouts"
  on public.payouts for select
  using (auth.uid() = user_id);

create policy "Users can insert own payouts"
  on public.payouts for insert
  with check (auth.uid() = user_id);

create policy "Users can update own payouts"
  on public.payouts for update
  using (auth.uid() = user_id);

create policy "Users can delete own payouts"
  on public.payouts for delete
  using (auth.uid() = user_id);

-- Performance indices
create index if not exists payouts_user_id_idx on public.payouts(user_id);
create index if not exists payouts_request_date_idx on public.payouts(request_date);
create index if not exists payouts_prop_firm_idx on public.payouts(prop_firm);
