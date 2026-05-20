-- =====================================================================
-- ALTO #1 — Rate limiting em operações de escrita
-- ALTO #2 — prayer_logs: unicidade de oração por dia por usuário
-- =====================================================================

-- -----------------------------------------------------------------------
-- 0. Coluna submitted_by para rastrear o autor real (inclusive posts anônimos)
--    Necessária para rate limiting em tabelas onde author_id pode ser null.
-- -----------------------------------------------------------------------

alter table public.prayer_requests
  add column if not exists submitted_by uuid references auth.users(id) on delete set null;

create index if not exists prayer_requests_submitted_by_created_idx
  on public.prayer_requests (submitted_by, created_at desc);

alter table public.community_posts
  add column if not exists submitted_by uuid references auth.users(id) on delete set null;

create index if not exists community_posts_submitted_by_created_idx
  on public.community_posts (submitted_by, created_at desc);

-- Backfill para linhas existentes (posts não-anônimos já têm author_id)
update public.prayer_requests  set submitted_by = author_id  where submitted_by is null and author_id is not null;
update public.community_posts  set submitted_by = author_id  where submitted_by is null and author_id is not null;

-- -----------------------------------------------------------------------
-- 1. Rate limit: prayer_requests (máx. 5 por hora por usuário)
-- -----------------------------------------------------------------------

create or replace function public.tgr_rate_prayer_requests()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  new.submitted_by := uid;
  if uid is null then return new; end if;

  if (
    select count(*) from public.prayer_requests
    where submitted_by = uid
      and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'Limite atingido: máximo 5 pedidos por hora. Aguarde antes de publicar mais.';
  end if;

  return new;
end;
$$;

drop trigger if exists rate_limit_prayer_requests on public.prayer_requests;
create trigger rate_limit_prayer_requests
  before insert on public.prayer_requests
  for each row execute function public.tgr_rate_prayer_requests();

-- -----------------------------------------------------------------------
-- 2. Rate limit: prayer_request_comments (máx. 20 por hora por usuário)
-- -----------------------------------------------------------------------

create or replace function public.tgr_rate_prayer_comments()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (
    select count(*) from public.prayer_request_comments
    where user_id = auth.uid()
      and created_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'Muitos comentários em pouco tempo. Aguarde 1 hora antes de comentar mais.';
  end if;

  return new;
end;
$$;

drop trigger if exists rate_limit_prayer_comments on public.prayer_request_comments;
create trigger rate_limit_prayer_comments
  before insert on public.prayer_request_comments
  for each row execute function public.tgr_rate_prayer_comments();

-- -----------------------------------------------------------------------
-- 3. Rate limit: community_posts (máx. 5 por hora por usuário)
-- -----------------------------------------------------------------------

create or replace function public.tgr_rate_community_posts()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  new.submitted_by := uid;
  if uid is null then return new; end if;

  if (
    select count(*) from public.community_posts
    where submitted_by = uid
      and created_at > now() - interval '1 hour'
      and deleted_at is null
  ) >= 5 then
    raise exception 'Limite atingido: máximo 5 publicações por hora. Aguarde antes de publicar mais.';
  end if;

  return new;
end;
$$;

drop trigger if exists rate_limit_community_posts on public.community_posts;
create trigger rate_limit_community_posts
  before insert on public.community_posts
  for each row execute function public.tgr_rate_community_posts();

-- -----------------------------------------------------------------------
-- 4. Rate limit: community_comments (máx. 30 por hora por usuário)
-- -----------------------------------------------------------------------

create or replace function public.tgr_rate_community_comments()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (
    select count(*) from public.community_comments
    where author_id = auth.uid()
      and created_at > now() - interval '1 hour'
      and deleted_at is null
  ) >= 30 then
    raise exception 'Muitos comentários em pouco tempo. Aguarde antes de comentar mais.';
  end if;

  return new;
end;
$$;

drop trigger if exists rate_limit_community_comments on public.community_comments;
create trigger rate_limit_community_comments
  before insert on public.community_comments
  for each row execute function public.tgr_rate_community_comments();

-- -----------------------------------------------------------------------
-- 5. prayer_logs: uma confirmação de oração por usuário por dia UTC
--    Remove duplicatas existentes (mantém o registro mais antigo por dia)
--    e adiciona índice único para enforcement futuro.
-- -----------------------------------------------------------------------

-- Remove duplicatas: mantém a primeira oração de cada usuário por dia
with ranked as (
  select
    id,
    row_number() over (
      partition by user_id, (prayed_at::date)
      order by prayed_at asc
    ) as rn
  from public.prayer_logs
)
delete from public.prayer_logs
where id in (select id from ranked where rn > 1);

-- Índice único: impede inserção de mais de uma oração por usuário por dia
create unique index if not exists prayer_logs_one_per_day
  on public.prayer_logs (user_id, (prayed_at::date));
