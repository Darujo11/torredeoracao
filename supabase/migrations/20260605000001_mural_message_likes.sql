-- Curtidas por mensagem individual no mural "orando agora"

create table if not exists public.mural_message_likes (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.mural_messages(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(message_id, user_id)
);

create index if not exists mural_message_likes_message_idx
  on public.mural_message_likes(message_id);

alter table public.mural_message_likes enable row level security;

create policy "mural_message_likes select all" on public.mural_message_likes
  for select using (true);

create policy "mural_message_likes insert auth" on public.mural_message_likes
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "mural_message_likes delete own" on public.mural_message_likes
  for delete to authenticated
  using (auth.uid() = user_id);

alter table public.mural_message_likes replica identity full;
do $$ begin
  execute 'alter publication supabase_realtime add table public.mural_message_likes';
exception when duplicate_object then null;
end $$;
