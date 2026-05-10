-- =====================================================================
-- APLIQUE no Supabase → SQL editor
-- Cria tabela de destaques (highlights) e notas da Bíblia
-- =====================================================================

create table if not exists public.bible_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null check (version in ('nvi','acf','aa')),
  abbrev text not null,
  book_name text not null,
  chapter int not null,
  verse_number int not null,
  start_offset int not null check (start_offset >= 0),
  end_offset int not null check (end_offset > start_offset),
  selected_text text not null,
  color text not null check (color in ('gold','blue','green','rose')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bible_highlights_chapter_idx
  on public.bible_highlights (user_id, abbrev, chapter, verse_number);

create index if not exists bible_highlights_user_created_idx
  on public.bible_highlights (user_id, created_at desc);

alter table public.bible_highlights enable row level security;

drop policy if exists "bible_highlights select own" on public.bible_highlights;
create policy "bible_highlights select own" on public.bible_highlights
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "bible_highlights insert own" on public.bible_highlights;
create policy "bible_highlights insert own" on public.bible_highlights
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "bible_highlights update own" on public.bible_highlights;
create policy "bible_highlights update own" on public.bible_highlights
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "bible_highlights delete own" on public.bible_highlights;
create policy "bible_highlights delete own" on public.bible_highlights
  for delete to authenticated using (auth.uid() = user_id);

-- Trigger para manter updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at_bible_highlights on public.bible_highlights;
create trigger set_updated_at_bible_highlights
before update on public.bible_highlights
for each row execute function public.set_updated_at();
