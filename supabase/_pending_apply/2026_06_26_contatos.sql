-- =====================================================================
-- Contatos: lista independente de pessoas (nome + WhatsApp + comunidade)
-- para cadastro manual / importação e disparo no WhatsApp via n8n.
-- Não é vinculada aos usuários do app (auth.users).
-- =====================================================================

create table if not exists public.contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 1 and 120),
  -- WhatsApp normalizado: apenas dígitos (DDI+DDD+número). Ex: 5511988887777
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,15}$'),
  -- Comunidade à qual a pessoa pertence (FK para churches, opcional).
  church_id uuid references public.churches(id) on delete set null,
  observacao text check (observacao is null or char_length(observacao) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (whatsapp)
);

create index if not exists contatos_church_idx on public.contatos (church_id);
create index if not exists contatos_nome_idx on public.contatos (lower(nome));

-- updated_at automático
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists contatos_set_updated_at on public.contatos;
create trigger contatos_set_updated_at
  before update on public.contatos
  for each row execute function public.set_updated_at();

-- =====================================================================
-- RLS: leitura para autenticados; escrita somente para admin.
-- =====================================================================
alter table public.contatos enable row level security;

drop policy if exists "contatos select authenticated" on public.contatos;
create policy "contatos select authenticated" on public.contatos
  for select to authenticated using (true);

drop policy if exists "contatos insert admin" on public.contatos;
create policy "contatos insert admin" on public.contatos
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "contatos update admin" on public.contatos;
create policy "contatos update admin" on public.contatos
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "contatos delete admin" on public.contatos;
create policy "contatos delete admin" on public.contatos
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));
