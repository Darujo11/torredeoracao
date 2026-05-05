-- =====================================================================
-- Torre de Oração 24h — Schema SQL
-- Execute este arquivo no SQL Editor do Supabase (uma vez).
-- =====================================================================

-- ---------- ENUMS ----------
do $$ begin
  create type public.app_role as enum ('admin', 'leader', 'intercessor');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.request_category as enum ('Saúde','Família','Trabalho','Espiritual','Gratidão','Outro');
exception when duplicate_object then null; end $$;

-- ---------- PROFILES ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- ---------- USER ROLES (separada por segurança) ----------
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

-- Função SECURITY DEFINER para evitar recursão em RLS
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- ---------- PRAYER SLOTS (96 turnos de 15min) ----------
create table if not exists public.prayer_slots (
  id uuid primary key default gen_random_uuid(),
  slot_index int not null unique check (slot_index between 0 and 95),
  start_minutes int not null check (start_minutes between 0 and 1425)
);
alter table public.prayer_slots enable row level security;

-- Seed dos 96 slots
insert into public.prayer_slots (slot_index, start_minutes)
select g, g * 15 from generate_series(0, 95) g
on conflict (slot_index) do nothing;

-- ---------- SLOT RESERVATIONS ----------
create table if not exists public.slot_reservations (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.prayer_slots(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  weekday int check (weekday between 0 and 6), -- null = todos os dias
  recurring boolean not null default true,
  created_at timestamptz not null default now(),
  unique (slot_id, user_id, weekday)
);
alter table public.slot_reservations enable row level security;

-- ---------- PRAYER LOGS (para streaks) ----------
create table if not exists public.prayer_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_id uuid not null references public.prayer_slots(id) on delete cascade,
  prayed_at timestamptz not null default now()
);
alter table public.prayer_logs enable row level security;
create index if not exists prayer_logs_user_date_idx on public.prayer_logs (user_id, prayed_at desc);

-- ---------- PRAYER REQUESTS ----------
create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  is_anonymous boolean not null default false,
  title text not null,
  description text not null,
  category public.request_category not null default 'Outro',
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.prayer_requests enable row level security;

-- ---------- REQUEST SUPPORTERS ----------
create table if not exists public.request_supporters (
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);
alter table public.request_supporters enable row level security;

-- =====================================================================
-- POLICIES
-- =====================================================================

-- profiles
drop policy if exists "profiles read all auth" on public.profiles;
create policy "profiles read all auth" on public.profiles
  for select to authenticated using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated using (auth.uid() = id);
drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

-- user_roles
drop policy if exists "user_roles read own" on public.user_roles;
create policy "user_roles read own" on public.user_roles
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "user_roles admin manage" on public.user_roles;
create policy "user_roles admin manage" on public.user_roles
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- prayer_slots (leitura pública)
drop policy if exists "slots read public" on public.prayer_slots;
create policy "slots read public" on public.prayer_slots
  for select using (true);

-- slot_reservations
drop policy if exists "reservations read public" on public.slot_reservations;
create policy "reservations read public" on public.slot_reservations
  for select using (true);
drop policy if exists "reservations insert own" on public.slot_reservations;
create policy "reservations insert own" on public.slot_reservations
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "reservations delete own" on public.slot_reservations;
create policy "reservations delete own" on public.slot_reservations
  for delete to authenticated using (auth.uid() = user_id);

-- prayer_logs
drop policy if exists "logs read own" on public.prayer_logs;
create policy "logs read own" on public.prayer_logs
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "logs insert own" on public.prayer_logs;
create policy "logs insert own" on public.prayer_logs
  for insert to authenticated with check (auth.uid() = user_id);

-- prayer_requests
drop policy if exists "requests read public" on public.prayer_requests;
create policy "requests read public" on public.prayer_requests
  for select using (true);
drop policy if exists "requests insert auth" on public.prayer_requests;
create policy "requests insert auth" on public.prayer_requests
  for insert to authenticated
  with check (
    (is_anonymous and author_id is null) or (auth.uid() = author_id)
  );
drop policy if exists "requests update author or admin" on public.prayer_requests;
create policy "requests update author or admin" on public.prayer_requests
  for update to authenticated
  using (auth.uid() = author_id or public.has_role(auth.uid(), 'admin'));
drop policy if exists "requests delete author or admin" on public.prayer_requests;
create policy "requests delete author or admin" on public.prayer_requests
  for delete to authenticated
  using (auth.uid() = author_id or public.has_role(auth.uid(), 'admin'));

-- request_supporters
drop policy if exists "supporters read public" on public.request_supporters;
create policy "supporters read public" on public.request_supporters
  for select using (true);
drop policy if exists "supporters insert own" on public.request_supporters;
create policy "supporters insert own" on public.request_supporters
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "supporters delete own" on public.request_supporters;
create policy "supporters delete own" on public.request_supporters
  for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- TRIGGER: criar profile + role 'intercessor' ao registrar usuário
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.raw_user_meta_data->>'phone'
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role) values (new.id, 'intercessor')
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- MOBILIZATION ALERTS (avisos do admin para mobilizar intercessores)
-- =====================================================================
create table if not exists public.mobilization_alerts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  message text not null check (char_length(message) between 1 and 2000),
  empty_slot_indexes int[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.mobilization_alerts enable row level security;

drop policy if exists "alerts read public" on public.mobilization_alerts;
create policy "alerts read public" on public.mobilization_alerts
  for select using (true);

drop policy if exists "alerts insert admin" on public.mobilization_alerts;
create policy "alerts insert admin" on public.mobilization_alerts
  for insert to authenticated
  with check (auth.uid() = author_id and public.has_role(auth.uid(), 'admin'));

-- Realtime
alter table public.mobilization_alerts replica identity full;
do $$ begin
  perform 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mobilization_alerts';
  if not found then
    execute 'alter publication supabase_realtime add table public.mobilization_alerts';
  end if;
end $$;

-- Garante que slot_reservations e prayer_logs também emitem realtime
alter table public.slot_reservations replica identity full;
alter table public.prayer_logs replica identity full;
do $$ begin
  if not exists (select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='slot_reservations') then
    execute 'alter publication supabase_realtime add table public.slot_reservations';
  end if;
  if not exists (select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='prayer_logs') then
    execute 'alter publication supabase_realtime add table public.prayer_logs';
  end if;
end $$;
