-- Ranking público de sequência atual de oração (top N)
-- SECURITY DEFINER para leitura agregada sem expor prayer_logs diretamente.

create or replace function public.get_prayer_streak_ranking(limit_n integer default 10)
returns table (
  user_id uuid,
  full_name text,
  streak integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with logs_by_day as (
    select
      l.user_id,
      (l.prayed_at at time zone 'America/Sao_Paulo')::date as day
    from public.prayer_logs l
    group by l.user_id, (l.prayed_at at time zone 'America/Sao_Paulo')::date
  ),
  bounds as (
    select
      u.id as user_id,
      coalesce(p.full_name, 'Intercessor(a)') as full_name,
      case
        when exists (
          select 1
          from logs_by_day d
          where d.user_id = u.id
            and d.day = (now() at time zone 'America/Sao_Paulo')::date
        )
          then (now() at time zone 'America/Sao_Paulo')::date
        else ((now() at time zone 'America/Sao_Paulo')::date - interval '1 day')::date
      end as start_day
    from auth.users u
    join public.profiles p on p.id = u.id
  ),
  streaks as (
    select
      b.user_id,
      b.full_name,
      (
        with recursive seq as (
          select
            b.user_id as uid,
            b.start_day as day,
            1 as n
          where exists (
            select 1
            from logs_by_day d
            where d.user_id = b.user_id
              and d.day = b.start_day
          )
          union all
          select
            s.uid,
            (s.day - interval '1 day')::date,
            s.n + 1
          from seq s
          where exists (
            select 1
            from logs_by_day d
            where d.user_id = s.uid
              and d.day = (s.day - interval '1 day')::date
          )
            and s.n < 365
        )
        select coalesce(max(seq.n), 0)::int from seq
      ) as streak
    from bounds b
  )
  select
    s.user_id,
    s.full_name,
    s.streak
  from streaks s
  where s.streak > 0
  order by s.streak desc, s.full_name asc
  limit greatest(coalesce(limit_n, 10), 1);
end;
$$;

grant execute on function public.get_prayer_streak_ranking(integer) to authenticated;
