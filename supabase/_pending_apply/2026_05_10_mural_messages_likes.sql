-- =====================================================================
-- APLIQUE ESTE SQL no painel do Lovable Cloud (Supabase) → SQL editor
-- Cria tabelas de comentários e curtidas do mural com retenção de 24h
-- =====================================================================

create table if not exists public.mural_messages (
  id uuid primary key default gen_random_uuid(),
  slot_index int not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  avatar_url text,
  text text not null check (char_length(text) between 1 and 240),
  created_at timestamptz not null default now()
);
create index if not exists mural_messages_created_at_idx
  on public.mural_messages (created_at desc);

alter table public.mural_messages enable row level security;

drop policy if exists "mural_messages select all" on public.mural_messages;
create policy "mural_messages select all" on public.mural_messages
  for select using (true);

drop policy if exists "mural_messages insert own" on public.mural_messages;
create policy "mural_messages insert own" on public.mural_messages
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "mural_messages delete own" on public.mural_messages;
create policy "mural_messages delete own" on public.mural_messages
  for delete to authenticated using (auth.uid() = user_id);

alter table public.mural_messages replica identity full;
do $$ begin
  begin
    execute 'alter publication supabase_realtime add table public.mural_messages';
  exception when duplicate_object then null;
  end;
end $$;

create table if not exists public.mural_likes (
  id uuid primary key default gen_random_uuid(),
  slot_index int not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists mural_likes_created_at_idx
  on public.mural_likes (created_at desc);
-- 1 curtida por (slot_index, user_id) por dia (UTC)
create unique index if not exists mural_likes_unique_per_day
  on public.mural_likes (slot_index, user_id, ((created_at at time zone 'utc')::date));

alter table public.mural_likes enable row level security;

drop policy if exists "mural_likes select all" on public.mural_likes;
create policy "mural_likes select all" on public.mural_likes
  for select using (true);

drop policy if exists "mural_likes insert own" on public.mural_likes;
create policy "mural_likes insert own" on public.mural_likes
  for insert to authenticated with check (auth.uid() = user_id);

alter table public.mural_likes replica identity full;
do $$ begin
  begin
    execute 'alter publication supabase_realtime add table public.mural_likes';
  exception when duplicate_object then null;
  end;
end $$;

-- (Opcional) Limpeza periódica via pg_cron, se a extensão estiver disponível:
-- select cron.schedule('mural_cleanup', '*/30 * * * *',
--   $$ delete from public.mural_messages where created_at < now() - interval '24 hours';
--      delete from public.mural_likes    where created_at < now() - interval '24 hours'; $$);
