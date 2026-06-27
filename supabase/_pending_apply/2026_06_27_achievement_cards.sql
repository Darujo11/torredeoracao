-- =====================================================================
-- Inventário de cartas de conquista (streak)
-- Regra: somente marcos de sequência acumulam cópias (xN).
-- =====================================================================

create table if not exists public.achievement_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null,
  copies int not null default 0 check (copies >= 0),
  first_earned_at timestamptz,
  last_earned_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

alter table public.achievement_cards enable row level security;

drop policy if exists "achievement cards read own" on public.achievement_cards;
create policy "achievement cards read own" on public.achievement_cards
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "achievement cards insert own" on public.achievement_cards;
create policy "achievement cards insert own" on public.achievement_cards
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "achievement cards update own" on public.achievement_cards;
create policy "achievement cards update own" on public.achievement_cards
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists achievement_cards_user_idx
  on public.achievement_cards (user_id);

create or replace function public.grant_streak_card_copy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_streak int := 0;
  today_local date := (now() at time zone 'America/Sao_Paulo')::date;
  cursor_day date;
  card_achievement_id text;
begin
  if new.user_id is null then
    return new;
  end if;

  -- Só conta quando o log inserido pertence ao dia local atual.
  if (new.prayed_at at time zone 'America/Sao_Paulo')::date <> today_local then
    return new;
  end if;

  cursor_day := today_local;
  while exists (
    select 1
    from public.prayer_logs l
    where l.user_id = new.user_id
      and (l.prayed_at at time zone 'America/Sao_Paulo')::date = cursor_day
  ) loop
    current_streak := current_streak + 1;
    cursor_day := (cursor_day - interval '1 day')::date;
    exit when current_streak >= 730;
  end loop;

  -- Marcos de sequência que viram carta (18 cartas totais no app:
  -- 15 de streak + 3 temáticas, mas somente streak repete cópias).
  select m.achievement_id
    into card_achievement_id
  from (
    values
      (3,   'streak-3'),
      (7,   'streak-7'),
      (14,  'streak-14'),
      (21,  'streak-21'),
      (30,  'streak-30'),
      (60,  'streak-60'),
      (90,  'streak-90'),
      (100, 'streak-100'),
      (120, 'streak-120'),
      (210, 'streak-210'),
      (240, 'streak-240'),
      (300, 'streak-300'),
      (330, 'streak-330'),
      (365, 'streak-365')
  ) as m(days, achievement_id)
  where m.days = current_streak
  limit 1;

  if card_achievement_id is null then
    return new;
  end if;

  insert into public.achievement_cards (
    user_id,
    achievement_id,
    copies,
    first_earned_at,
    last_earned_at,
    updated_at
  )
  values (
    new.user_id,
    card_achievement_id,
    1,
    now(),
    now(),
    now()
  )
  on conflict (user_id, achievement_id)
  do update set
    copies = public.achievement_cards.copies + 1,
    last_earned_at = now(),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists trg_grant_streak_card_copy on public.prayer_logs;
create trigger trg_grant_streak_card_copy
  after insert on public.prayer_logs
  for each row execute function public.grant_streak_card_copy();
