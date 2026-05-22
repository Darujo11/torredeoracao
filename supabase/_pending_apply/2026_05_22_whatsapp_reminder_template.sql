-- Configuracao de lembretes automáticos WhatsApp (template manual + toggle)
alter table public.prayer_settings
  add column if not exists whatsapp_reminder_enabled boolean not null default true,
  add column if not exists whatsapp_reminder_template text;
