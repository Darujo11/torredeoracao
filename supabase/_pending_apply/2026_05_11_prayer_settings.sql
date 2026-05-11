-- Configurações globais da Torre (singleton) + RPC para resetar a grade de turnos.
create table if not exists public.prayer_settings (
  id text primary key default 'global',
  slot_duration_minutes int not null default 15
    check (slot_duration_minutes between 5 and 240 and 1440 % slot_duration_minutes = 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint prayer_settings_singleton check (id = 'global')
);

insert into public.prayer_settings (id, slot_duration_minutes)
values ('global', 15)
on conflict (id) do nothing;

-- Remover limites antigos (96 slots fixos / 15min) para permitir grades dinâmicas.
alter table public.prayer_slots drop constraint if exists prayer_slots_slot_index_check;
alter table public.prayer_slots drop constraint if exists prayer_slots_start_minutes_check;
alter table public.prayer_slots
  add constraint prayer_slots_slot_index_check check (slot_index >= 0 and slot_index < 288),
  add constraint prayer_slots_start_minutes_check check (start_minutes between 0 and 1439);

alter table public.prayer_settings enable row level security;

drop policy if exists "prayer_settings readable by all" on public.prayer_settings;
create policy "prayer_settings readable by all"
  on public.prayer_settings for select
  using (true);

drop policy if exists "prayer_settings updatable by admins" on public.prayer_settings;
create policy "prayer_settings updatable by admins"
  on public.prayer_settings for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Realtime
do $$ begin
  alter publication supabase_realtime add table public.prayer_settings;
exception when duplicate_object then null; end $$;

-- RPC: apaga reservas e turnos, recria a grade na nova duração e atualiza settings.
create or replace function public.reset_prayer_slots(new_duration int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  total int;
  i int;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Apenas administradores podem alterar a duração dos turnos';
  end if;

  if new_duration is null or new_duration < 5 or new_duration > 240 then
    raise exception 'Duração inválida (use entre 5 e 240 minutos)';
  end if;

  if 1440 % new_duration <> 0 then
    raise exception 'Duração precisa ser um divisor de 1440 minutos';
  end if;

  delete from public.slot_reservations;
  delete from public.prayer_slots;

  total := 1440 / new_duration;
  for i in 0..total - 1 loop
    insert into public.prayer_slots (slot_index, start_minutes)
    values (i, i * new_duration);
  end loop;

  update public.prayer_settings
     set slot_duration_minutes = new_duration,
         updated_at = now(),
         updated_by = auth.uid()
   where id = 'global';
end;
$$;

revoke all on function public.reset_prayer_slots(int) from public;
grant execute on function public.reset_prayer_slots(int) to authenticated;
