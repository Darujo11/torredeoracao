-- Comments on prayer requests
create table if not exists public.prayer_request_comments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists prayer_request_comments_request_id_created_at_idx
  on public.prayer_request_comments (request_id, created_at desc);

alter table public.prayer_request_comments enable row level security;

drop policy if exists "Comments are readable by everyone" on public.prayer_request_comments;
create policy "Comments are readable by everyone"
  on public.prayer_request_comments for select using (true);

drop policy if exists "Users can insert their own comments" on public.prayer_request_comments;
create policy "Users can insert their own comments"
  on public.prayer_request_comments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own comments" on public.prayer_request_comments;
create policy "Users can delete their own comments"
  on public.prayer_request_comments for delete
  using (auth.uid() = user_id);

-- Realtime
alter table public.prayer_request_comments replica identity full;

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'prayer_request_comments'
  ) then
    execute 'alter publication supabase_realtime add table public.prayer_request_comments';
  end if;
end $$;
