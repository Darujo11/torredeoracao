-- =====================================================================
-- Curtidas em pedidos de oração (toggle: insert/delete)
-- =====================================================================

create table if not exists public.prayer_request_likes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (request_id, user_id)
);

create index if not exists prayer_request_likes_request_idx
  on public.prayer_request_likes (request_id);
create index if not exists prayer_request_likes_user_idx
  on public.prayer_request_likes (user_id);

alter table public.prayer_request_likes enable row level security;

drop policy if exists "prayer_request_likes select all" on public.prayer_request_likes;
create policy "prayer_request_likes select all" on public.prayer_request_likes
  for select using (true);

drop policy if exists "prayer_request_likes insert own" on public.prayer_request_likes;
create policy "prayer_request_likes insert own" on public.prayer_request_likes
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "prayer_request_likes delete own" on public.prayer_request_likes;
create policy "prayer_request_likes delete own" on public.prayer_request_likes
  for delete to authenticated using (auth.uid() = user_id);

alter table public.prayer_request_likes replica identity full;
do $$ begin
  begin
    execute 'alter publication supabase_realtime add table public.prayer_request_likes';
  exception when duplicate_object then null;
  end;
end $$;
