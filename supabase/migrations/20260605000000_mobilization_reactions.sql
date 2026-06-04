-- Curtidas e comentários em alertas de mobilização

create table if not exists public.mobilization_likes (
  id         uuid primary key default gen_random_uuid(),
  alert_id   uuid not null references public.mobilization_alerts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(alert_id, user_id)
);

alter table public.mobilization_likes enable row level security;

create policy "mobilization_likes select all" on public.mobilization_likes
  for select using (true);

create policy "mobilization_likes insert auth" on public.mobilization_likes
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "mobilization_likes delete own" on public.mobilization_likes
  for delete to authenticated
  using (auth.uid() = user_id);

alter table public.mobilization_likes replica identity full;
do $$ begin
  execute 'alter publication supabase_realtime add table public.mobilization_likes';
exception when duplicate_object then null;
end $$;

create table if not exists public.mobilization_comments (
  id         uuid primary key default gen_random_uuid(),
  alert_id   uuid not null references public.mobilization_alerts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  text       text not null check(char_length(text) between 1 and 280),
  created_at timestamptz not null default now()
);

create index if not exists mobilization_comments_alert_idx
  on public.mobilization_comments(alert_id, created_at);

alter table public.mobilization_comments enable row level security;

create policy "mobilization_comments select all" on public.mobilization_comments
  for select using (true);

create policy "mobilization_comments insert auth" on public.mobilization_comments
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "mobilization_comments delete own or admin" on public.mobilization_comments
  for delete to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

alter table public.mobilization_comments replica identity full;
do $$ begin
  execute 'alter publication supabase_realtime add table public.mobilization_comments';
exception when duplicate_object then null;
end $$;
