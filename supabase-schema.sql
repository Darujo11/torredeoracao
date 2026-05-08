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

-- =====================================================================
-- COMUNIDADE (mural de posts, comentários, curtidas, denúncias)
-- =====================================================================
do $$ begin
  create type public.community_category as enum ('Testemunho','Reflexão','Aviso','Versículo','Gratidão','Outro');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.like_target as enum ('post','comment');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_status as enum ('open','resolved','ignored');
exception when duplicate_object then null; end $$;

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  is_anonymous boolean not null default false,
  category public.community_category not null default 'Outro',
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.community_posts enable row level security;

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.community_comments enable row level security;
create index if not exists community_comments_post_idx on public.community_comments(post_id, created_at);

create table if not exists public.community_likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type public.like_target not null,
  target_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);
alter table public.community_likes enable row level security;
create index if not exists community_likes_target_idx on public.community_likes(target_type, target_id);

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  target_type public.like_target not null,
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 300),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz
);
alter table public.community_reports enable row level security;

-- POLICIES
drop policy if exists "cposts read public" on public.community_posts;
create policy "cposts read public" on public.community_posts for select using (true);
drop policy if exists "cposts insert auth" on public.community_posts;
create policy "cposts insert auth" on public.community_posts for insert to authenticated
  with check ((is_anonymous and author_id is null) or auth.uid() = author_id);
drop policy if exists "cposts update author or admin" on public.community_posts;
create policy "cposts update author or admin" on public.community_posts for update to authenticated
  using (auth.uid() = author_id or public.has_role(auth.uid(), 'admin'));
drop policy if exists "cposts delete author or admin" on public.community_posts;
create policy "cposts delete author or admin" on public.community_posts for delete to authenticated
  using (auth.uid() = author_id or public.has_role(auth.uid(), 'admin'));

drop policy if exists "ccomments read public" on public.community_comments;
create policy "ccomments read public" on public.community_comments for select using (true);
drop policy if exists "ccomments insert auth" on public.community_comments;
create policy "ccomments insert auth" on public.community_comments for insert to authenticated
  with check (auth.uid() = author_id);
drop policy if exists "ccomments update author or admin" on public.community_comments;
create policy "ccomments update author or admin" on public.community_comments for update to authenticated
  using (auth.uid() = author_id or public.has_role(auth.uid(), 'admin'));
drop policy if exists "ccomments delete author or admin" on public.community_comments;
create policy "ccomments delete author or admin" on public.community_comments for delete to authenticated
  using (auth.uid() = author_id or public.has_role(auth.uid(), 'admin'));

drop policy if exists "clikes read public" on public.community_likes;
create policy "clikes read public" on public.community_likes for select using (true);
drop policy if exists "clikes insert own" on public.community_likes;
create policy "clikes insert own" on public.community_likes for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "clikes delete own" on public.community_likes;
create policy "clikes delete own" on public.community_likes for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "creports insert auth" on public.community_reports;
create policy "creports insert auth" on public.community_reports for insert to authenticated
  with check (auth.uid() = reporter_id);
drop policy if exists "creports read admin" on public.community_reports;
create policy "creports read admin" on public.community_reports for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "creports update admin" on public.community_reports;
create policy "creports update admin" on public.community_reports for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Realtime
alter table public.community_posts replica identity full;
alter table public.community_comments replica identity full;
alter table public.community_likes replica identity full;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_posts') then
    execute 'alter publication supabase_realtime add table public.community_posts'; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_comments') then
    execute 'alter publication supabase_realtime add table public.community_comments'; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_likes') then
    execute 'alter publication supabase_realtime add table public.community_likes'; end if;
end $$;

-- =====================================================================
-- VIEW PÚBLICA: slots orados (sem expor user_id)
-- Permite que toda a comunidade veja quais slots já foram orados.
-- =====================================================================
create or replace view public.prayed_slots_public as
select slot_id, prayed_at
from public.prayer_logs;

alter view public.prayed_slots_public set (security_invoker = off);
grant select on public.prayed_slots_public to authenticated, anon;
