-- =====================================================================
-- Webhook de conquistas por sequência de oração (streak)
-- Envia para: https://webhook.autozapx.com/webhook/conquistas
-- Payload: número (whatsapp), nome e conquista alcançada
-- =====================================================================

-- URL configurável
insert into public.app_settings (key, value)
values ('webhook_conquistas_url', 'https://webhook.autozapx.com/webhook/conquistas')
on conflict (key) do update set value = excluded.value, updated_at = now();

-- Log para não enviar a mesma conquista duas vezes para o mesmo usuário
create table if not exists public.achievement_webhook_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  milestone_days int not null,
  milestone_title text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, milestone_days)
);

alter table public.achievement_webhook_logs enable row level security;

drop policy if exists "achievement logs read own" on public.achievement_webhook_logs;
create policy "achievement logs read own" on public.achievement_webhook_logs
  for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.notify_streak_achievement()
returns trigger
language plpgsql
security definer
set search_path = public, net, extensions
as $$
declare
  webhook_url text;
  p_name text;
  p_phone text;
  phone_fmt text;
  current_streak int := 0;
  v_achievement_id text;
  v_milestone_days int;
  v_milestone_title text;
  v_milestone_desc text;
  today_local date := (now() at time zone 'America/Sao_Paulo')::date;
  start_day date;
  cursor_day date;
  seen_today boolean := false;
begin
  -- Só processa para o próprio usuário, no dia atual local.
  if new.user_id is null then
    return new;
  end if;

  if (new.prayed_at at time zone 'America/Sao_Paulo')::date <> today_local then
    return new;
  end if;

  select value into webhook_url
  from public.app_settings
  where key = 'webhook_conquistas_url';

  if webhook_url is null or webhook_url = '' then
    return new;
  end if;

  -- Dados do perfil
  select p.full_name, p.phone
    into p_name, p_phone
  from public.profiles p
  where p.id = new.user_id;

  phone_fmt := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if phone_fmt <> '' and left(phone_fmt, 2) <> '55' then
    phone_fmt := '55' || phone_fmt;
  end if;
  if phone_fmt = '' then phone_fmt := null; end if;

  -- Calcula streak atual (regra igual ao frontend: se não orou hoje, começa ontem)
  if exists (
    select 1
    from public.prayer_logs l
    where l.user_id = new.user_id
      and (l.prayed_at at time zone 'America/Sao_Paulo')::date = today_local
  ) then
    start_day := today_local;
    seen_today := true;
  else
    start_day := (today_local - interval '1 day')::date;
  end if;

  if not seen_today then
    return new;
  end if;

  cursor_day := start_day;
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

  -- Marcos de conquista (mesmo catálogo do app)
  select m.achievement_id, m.days, m.title, m.descricao
    into v_achievement_id, v_milestone_days, v_milestone_title, v_milestone_desc
  from (
    values
      ('streak-3',   3,   'Primeira fagulha',       '3 dias seguidos'),
      ('streak-7',   7,   'Semana de fogo',         '1 semana inteira'),
      ('streak-14',  14,  'Quinzena fiel',          '14 dias seguidos'),
      ('streak-21',  21,  'Hábito formado',         '21 dias seguidos'),
      ('streak-30',  30,  'Atalaia Fiel',           '1 mês de oração'),
      ('streak-60',  60,  'Vigília firme',          '2 meses de oração'),
      ('streak-90',  90,  'Trimestre de fogo',      '3 meses de oração'),
      ('streak-100', 100, 'Centena de fogo',        '3 meses e 10 dias de oração'),
      ('streak-120', 120, 'Estação ardente',        '4 meses de oração'),
      ('streak-210', 210, 'Tocha da perseverança',  '7 meses de oração'),
      ('streak-240', 240, 'Guarda valente',         '8 meses de oração'),
      ('streak-300', 300, 'Chama incessante',       '10 meses de oração'),
      ('streak-330', 330, 'Resistência de fogo',    '11 meses de oração'),
      ('streak-365', 365, '1 ano em chamas',        '12 meses e 5 dias de oração')
  ) as m(achievement_id, days, title, descricao)
  where m.days = current_streak
  limit 1;

  -- Se não bateu marco hoje, encerra
  if v_milestone_days is null then
    return new;
  end if;

  -- Dedupe por usuário + marco
  insert into public.achievement_webhook_logs (user_id, milestone_days, milestone_title)
  values (new.user_id, v_milestone_days, v_milestone_title)
  on conflict (user_id, milestone_days) do nothing;

  if not found then
    return new;
  end if;

  perform net.http_post(
    url := webhook_url,
    body := jsonb_build_object(
      'evento', 'conquista_alcancada',
      'nome', coalesce(nullif(trim(p_name), ''), 'Intercessor(a)'),
      'whatsapp', phone_fmt,
      'conquista_id', v_achievement_id,
      'conquista', v_milestone_title,
      'descricao_conquista', v_milestone_desc,
      'marco_dias', v_milestone_days,
      'dias_seguidos', current_streak,
      'user_id', new.user_id,
      'timestamp', now()
    ),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );

  return new;
end;
$$;

drop trigger if exists trg_notify_streak_achievement on public.prayer_logs;
create trigger trg_notify_streak_achievement
  after insert on public.prayer_logs
  for each row execute function public.notify_streak_achievement();
