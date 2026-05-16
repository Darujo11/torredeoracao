-- Aumenta o limite de caracteres da mensagem de avisos para 1500.
alter table public.admin_announcements
  drop constraint if exists admin_announcements_message_check;

alter table public.admin_announcements
  add constraint admin_announcements_message_check
  check (char_length(message) between 1 and 1500);
