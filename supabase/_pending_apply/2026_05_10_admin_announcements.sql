-- =====================================================================
-- Aplicar no Lovable Cloud → SQL editor
-- Mural global de avisos do admin + políticas extras de admin
-- =====================================================================

-- 1. Tabela de avisos do admin
create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) between 1 and 500),
  active boolean not null default true,
  author_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_announcements_active_created_idx
  on public.admin_announcements (active, created_at desc);

alter table public.admin_announcements enable row level security;

drop policy if exists "announcements select active or admin" on public.admin_announcements;
create policy "announcements select active or admin" on public.admin_announcements
  for select using (active = true or public.has_role(auth.uid(), 'admin'));

drop policy if exists "announcements insert admin" on public.admin_announcements;
create policy "announcements insert admin" on public.admin_announcements
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') and auth.uid() = author_id);

drop policy if exists "announcements update admin" on public.admin_announcements;
create policy "announcements update admin" on public.admin_announcements
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "announcements delete admin" on public.admin_announcements;
create policy "announcements delete admin" on public.admin_announcements
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

alter table public.admin_announcements replica identity full;
do $$ begin
  begin
    execute 'alter publication supabase_realtime add table public.admin_announcements';
  exception when duplicate_object then null;
  end;
end $$;

-- 2. Políticas de admin para apagar/editar conteúdo de qualquer usuário
--    (prayer_request_comments e mural_messages ainda só permitiam dono)

drop policy if exists "Admins can update any comment" on public.prayer_request_comments;
create policy "Admins can update any comment"
  on public.prayer_request_comments for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can delete any comment" on public.prayer_request_comments;
create policy "Admins can delete any comment"
  on public.prayer_request_comments for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "mural_messages admin update" on public.mural_messages;
create policy "mural_messages admin update"
  on public.mural_messages for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "mural_messages admin delete" on public.mural_messages;
create policy "mural_messages admin delete"
  on public.mural_messages for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- 3. Bootstrap do admin fixo (admin@torre.local / Vidanova)
--    Após signUp/signIn no app, o usuário com esse email pode chamar
--    public.bootstrap_fixed_admin() para receber a role 'admin'.
create or replace function public.bootstrap_fixed_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  uemail text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  select email into uemail from auth.users where id = uid;
  if uemail is null or lower(uemail) <> 'admin@torre.local' then
    raise exception 'forbidden';
  end if;
  insert into public.user_roles (user_id, role)
    values (uid, 'admin'::app_role)
    on conflict (user_id, role) do nothing;
end;
$$;

grant execute on function public.bootstrap_fixed_admin() to authenticated;
