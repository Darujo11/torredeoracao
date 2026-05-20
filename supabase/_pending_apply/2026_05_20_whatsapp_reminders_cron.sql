-- =====================================================================
-- Lembretes WhatsApp automáticos — 30 minutos antes do turno
--
-- Como aplicar:
--   1) Aplique 2026_05_20_whatsapp_system.sql ANTES deste arquivo.
--   2) No Supabase Dashboard → Project Settings → API: copie o
--      Service Role Key (apenas a chave) e o Project URL.
--   3) No SQL Editor, defina o segredo do cron e o service role key
--      como GUCs antes de rodar este script (ou edite as duas linhas
--      ALTER DATABASE abaixo):
--
--        ALTER DATABASE postgres SET app.cron_secret = '<gere uma string longa>';
--        ALTER DATABASE postgres SET app.service_role_key = '<service role key>';
--        ALTER DATABASE postgres SET app.project_url = 'https://jsecszctqyneehonquia.supabase.co';
--
--   4) No Supabase Dashboard → Edge Functions → Secrets, adicione o
--      mesmo CRON_SECRET (mesmo valor da GUC app.cron_secret).
--   5) Execute este script.
-- =====================================================================

-- Habilita extensões necessárias para o cron HTTP
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- -----------------------------------------------------------------------
-- 1. Tabela de deduplicação: garante que cada usuário só recebe um
--    lembrete por turno por dia (no fuso horário dele).
-- -----------------------------------------------------------------------

create table if not exists public.whatsapp_reminders_sent (
  id        uuid        primary key default gen_random_uuid(),
  user_id   uuid        not null references auth.users(id) on delete cascade,
  slot_id   uuid        not null references public.prayer_slots(id) on delete cascade,
  for_date  date        not null,
  sent_at   timestamptz not null default now(),
  unique (user_id, slot_id, for_date)
);

alter table public.whatsapp_reminders_sent enable row level security;

-- Apenas admins consultam o histórico de envios
create policy "wa_reminders_sent_admin_select"
  on public.whatsapp_reminders_sent
  for select
  to authenticated
  using (
    exists (
      select 1 from public.user_roles
      where user_id = auth.uid() and role = 'admin'
    )
  );

-- Edge Function escreve via service role (bypass RLS)
-- Nenhuma policy de INSERT para usuários comuns.

create index if not exists wa_reminders_sent_user_date_idx
  on public.whatsapp_reminders_sent (user_id, for_date);

-- -----------------------------------------------------------------------
-- 2. Limpeza automática: descarta registros com mais de 30 dias
-- -----------------------------------------------------------------------

select cron.schedule(
  'whatsapp-reminders-cleanup',
  '15 4 * * *',  -- 04:15 todos os dias
  $$ delete from public.whatsapp_reminders_sent where sent_at < now() - interval '30 days' $$
);

-- -----------------------------------------------------------------------
-- 3. Agendamento: a cada 5 minutos chama a Edge Function `whatsapp-manager`
--    com action=cron-reminders e o X-Cron-Secret no header.
--
--    Edite os GUCs (passo 2 do cabeçalho) ou substitua os valores
--    inline abaixo antes de rodar.
-- -----------------------------------------------------------------------

select cron.schedule(
  'whatsapp-reminders-30min',
  '*/5 * * * *',
  format($$
    select net.http_post(
      url     := %L || '/functions/v1/whatsapp-manager?action=cron-reminders',
      headers := jsonb_build_object(
        'Content-Type',    'application/json',
        'Authorization',   'Bearer ' || %L,
        'x-cron-secret',   %L
      ),
      body    := '{}'::jsonb
    );
  $$,
    current_setting('app.project_url',       true),
    current_setting('app.service_role_key',  true),
    current_setting('app.cron_secret',       true)
  )
);

-- -----------------------------------------------------------------------
-- Para conferir os jobs: select * from cron.job;
-- Para desabilitar:      select cron.unschedule('whatsapp-reminders-30min');
-- -----------------------------------------------------------------------
