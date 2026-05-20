-- =====================================================================
-- Sistema de Lembretes WhatsApp via Evolution API
-- =====================================================================

-- -----------------------------------------------------------------------
-- 1. Tabela: whatsapp_sessions
--    Armazena o estado da conexão WhatsApp da instância do app.
--    Apenas um registro por vez (o administrador conecta seu número).
-- -----------------------------------------------------------------------

create table if not exists public.whatsapp_sessions (
  id            uuid        primary key default gen_random_uuid(),
  instance_name text        not null default 'torre-de-oracao',
  status        text        not null default 'disconnected',
  phone_number  text,
  connected_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Apenas admins gerenciam sessões WhatsApp
alter table public.whatsapp_sessions enable row level security;

create policy "whatsapp_sessions_admin_all"
  on public.whatsapp_sessions
  for all
  to authenticated
  using (
    exists (
      select 1 from public.user_roles
      where user_id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles
      where user_id = auth.uid() and role = 'admin'
    )
  );

-- -----------------------------------------------------------------------
-- 2. profiles: garantir coluna phone (caso ainda não exista)
--    Usada para enviar lembretes WhatsApp aos intercessores.
-- -----------------------------------------------------------------------

alter table public.profiles
  add column if not exists phone text;

-- Índice para busca rápida de usuários com telefone + reservas
create index if not exists profiles_phone_not_null_idx
  on public.profiles (id)
  where phone is not null;

-- -----------------------------------------------------------------------
-- 3. Backfill: popular phone nos perfis de quem já se cadastrou
--    O login usa email = digits@torredeoracao.app, então podemos
--    recuperar o número a partir de raw_user_meta_data ou do email.
-- -----------------------------------------------------------------------

update public.profiles p
set phone = coalesce(
  (select au.raw_user_meta_data->>'phone'
   from auth.users au
   where au.id = p.id
     and au.raw_user_meta_data->>'phone' is not null),
  (select replace(au.email, '@torredeoracao.app', '')
   from auth.users au
   where au.id = p.id
     and au.email like '%@torredeoracao.app')
)
where p.phone is null;
