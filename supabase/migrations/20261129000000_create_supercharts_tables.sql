-- ============================================================================
-- DFX SUPERCHARTS — USER WORKSPACES, DRAWINGS, WATCHLISTS & ALERTS (RLS)
-- Compatible with Supabase PostgreSQL & Row Level Security
-- ============================================================================

-- 1. SAVED SUPERCHART WORKSPACES / LAYOUTS
create table if not exists public.superchart_layouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'Default Superchart',
  symbol text not null default 'BTCUSD',
  timeframe text not null default '15m',
  chart_type text not null default 'candlestick',
  theme text not null default 'dark',
  indicators jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  replay_state jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. PERSISTENT CHART DRAWINGS
create table if not exists public.superchart_drawings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  layout_id uuid references public.superchart_layouts(id) on delete cascade,
  symbol text not null,
  timeframe text not null,
  tool_type text not null,
  anchors jsonb not null default '[]'::jsonb,
  style jsonb not null default '{}'::jsonb,
  locked boolean not null default false,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. MULTIPLE NAMED WATCHLISTS
create table if not exists public.superchart_watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'Main Watchlist',
  symbols jsonb not null default '["DXY","EURUSD","GBPUSD","XAUUSD","USDCHF","USDJPY","NAS100","US30","BTCUSD"]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. PRICE & INDICATOR ALERTS
create table if not exists public.superchart_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  symbol text not null,
  condition text not null,
  target_value numeric not null,
  indicator_id text,
  expires_at timestamptz,
  status text not null default 'active',
  triggered_at timestamptz,
  trigger_price numeric,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ENABLE RLS & CREATE POLICIES
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'superchart_layouts',
    'superchart_drawings',
    'superchart_watchlists',
    'superchart_alerts'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('grant all on public.%I to service_role', tbl);
    execute format('alter table public.%I enable row level security', tbl);

    execute format('drop policy if exists "own select" on public.%I', tbl);
    execute format('create policy "own select" on public.%I for select to authenticated using (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "own insert" on public.%I', tbl);
    execute format('create policy "own insert" on public.%I for insert to authenticated with check (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "own update" on public.%I', tbl);
    execute format('create policy "own update" on public.%I for update to authenticated using (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "own delete" on public.%I', tbl);
    execute format('create policy "own delete" on public.%I for delete to authenticated using (auth.uid() = user_id)', tbl);
  end loop;
end $$;

-- INDEXES
create index if not exists idx_sc_layouts_user on public.superchart_layouts(user_id);
create index if not exists idx_sc_drawings_user_sym on public.superchart_drawings(user_id, symbol);
create index if not exists idx_sc_watchlists_user on public.superchart_watchlists(user_id);
create index if not exists idx_sc_alerts_user_status on public.superchart_alerts(user_id, status);
