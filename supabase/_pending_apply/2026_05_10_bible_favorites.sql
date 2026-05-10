-- =====================================================================
-- APLIQUE ESTE SQL no painel do Supabase → SQL editor
-- Cria tabela de favoritos da Bíblia (versículos e capítulos)
-- =====================================================================

create table if not exists public.bible_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('verse','chapter')),
  version text not null check (version in ('nvi','acf','aa')),
  abbrev text not null,
  book_name text not null,
  chapter int not null,
  number int,
  text_snippet text,
  note text,
  created_at timestamptz not null default now()
);

-- Evita duplicatas (number nulo vira 0 para o índice único)
create unique index if not exists bible_favorites_unique
  on public.bible_favorites (user_id, kind, version, abbrev, chapter, coalesce(number, 0));

create index if not exists bible_favorites_user_created_idx
  on public.bible_favorites (user_id, created_at desc);

alter table public.bible_favorites enable row level security;

drop policy if exists "bible_favorites select own" on public.bible_favorites;
create policy "bible_favorites select own" on public.bible_favorites
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "bible_favorites insert own" on public.bible_favorites;
create policy "bible_favorites insert own" on public.bible_favorites
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "bible_favorites update own" on public.bible_favorites;
create policy "bible_favorites update own" on public.bible_favorites
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "bible_favorites delete own" on public.bible_favorites;
create policy "bible_favorites delete own" on public.bible_favorites
  for delete to authenticated using (auth.uid() = user_id);
