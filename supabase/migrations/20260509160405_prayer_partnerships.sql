-- Parcerias de oração: usuários que se associam para vigiar juntos
create table if not exists public.prayer_partnerships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  partner_id   uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','active','ended')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  ended_at timestamptz,
  unique (requester_id, partner_id),
  check (requester_id <> partner_id)
);

create index if not exists prayer_partnerships_partner_idx on public.prayer_partnerships (partner_id, status);
create index if not exists prayer_partnerships_requester_idx on public.prayer_partnerships (requester_id, status);

alter table public.prayer_partnerships enable row level security;

drop policy if exists "partnerships read involved" on public.prayer_partnerships;
create policy "partnerships read involved" on public.prayer_partnerships
  for select to authenticated
  using (auth.uid() = requester_id or auth.uid() = partner_id);

drop policy if exists "partnerships insert as requester" on public.prayer_partnerships;
create policy "partnerships insert as requester" on public.prayer_partnerships
  for insert to authenticated
  with check (auth.uid() = requester_id and status = 'pending');

drop policy if exists "partnerships update involved" on public.prayer_partnerships;
create policy "partnerships update involved" on public.prayer_partnerships
  for update to authenticated
  using (auth.uid() = requester_id or auth.uid() = partner_id)
  with check (auth.uid() = requester_id or auth.uid() = partner_id);

drop policy if exists "partnerships delete involved" on public.prayer_partnerships;
create policy "partnerships delete involved" on public.prayer_partnerships
  for delete to authenticated
  using (auth.uid() = requester_id or auth.uid() = partner_id);

-- Realtime
alter table public.prayer_partnerships replica identity full;
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='prayer_partnerships'
  ) then
    execute 'alter publication supabase_realtime add table public.prayer_partnerships';
  end if;
end $$;
