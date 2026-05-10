-- Add optional title to admin announcements
alter table public.admin_announcements
  add column if not exists title text;
