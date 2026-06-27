-- =====================================================================
-- Webhook de novo pedido de oração (server-side via pg_net).
-- Dispara um POST para o n8n a cada pedido criado — sem CORS e sem
-- expor a URL no navegador. Mesmo padrão de notify_slot_reservation.
-- =====================================================================

-- URL do webhook (configurável em app_settings, como as demais)
insert into public.app_settings (key, value)
values ('webhook_pedido_url', 'https://webhook.autozapx.com/webhook/pedido')
on conflict (key) do update set value = excluded.value, updated_at = now();

create or replace function public.notify_prayer_request()
returns trigger
language plpgsql
security definer
set search_path = public, net, extensions
as $$
declare
  webhook_url text;
  p_name      text;
  p_phone     text;
  c_name      text;
  phone_fmt   text;
begin
  select value into webhook_url from app_settings where key = 'webhook_pedido_url';
  if webhook_url is null or webhook_url = '' then
    return new;
  end if;

  -- Autor (apenas quando não anônimo)
  if new.is_anonymous = false and new.author_id is not null then
    select p.full_name, p.phone, ch.name
      into p_name, p_phone, c_name
      from profiles p
      left join churches ch on ch.id = p.church_id
      where p.id = new.author_id;

    phone_fmt := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
    if phone_fmt <> '' and left(phone_fmt, 2) <> '55' then
      phone_fmt := '55' || phone_fmt;
    end if;
    if phone_fmt = '' then phone_fmt := null; end if;
  end if;

  perform net.http_post(
    url     := webhook_url,
    body    := jsonb_build_object(
      'evento',     'novo_pedido',
      'nome',       case when new.is_anonymous then 'Anônimo' else coalesce(p_name, 'Intercessor') end,
      'titulo',     new.title,
      'texto',      new.description,
      'categoria',  new.category,
      'anonimo',    new.is_anonymous,
      'whatsapp',   case when new.is_anonymous then null else phone_fmt end,
      'comunidade', case when new.is_anonymous then null else c_name end,
      'dia',        to_char((now() at time zone 'America/Sao_Paulo'), 'DD/MM/YYYY'),
      'pedido_id',  new.id,
      'timestamp',  now()
    ),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );

  return new;
end;
$$;

drop trigger if exists trg_notify_prayer_request on public.prayer_requests;
create trigger trg_notify_prayer_request
  after insert on public.prayer_requests
  for each row execute function public.notify_prayer_request();
