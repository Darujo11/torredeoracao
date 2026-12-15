-- Registro dos pedidos de "Esqueceu a senha?" (edge function recover-password),
-- usado para limitar abuso: sem isso qualquer pessoa podia trocar a senha de
-- qualquer membro repetidamente e disparar mensagens em massa no WhatsApp.
-- Só a service role (edge function) acessa: RLS ligado e sem políticas.
create table if not exists public.password_recovery_requests (
  id bigint generated always as identity primary key,
  phone text not null,
  ip text,
  created_at timestamptz not null default now()
);

alter table public.password_recovery_requests enable row level security;
revoke all on public.password_recovery_requests from anon, authenticated;

create index if not exists password_recovery_requests_phone_idx
  on public.password_recovery_requests (phone, created_at desc);
create index if not exists password_recovery_requests_ip_idx
  on public.password_recovery_requests (ip, created_at desc);
