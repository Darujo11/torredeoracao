-- Habilita realtime para request_supporters (notificar autor quando alguém ora pelo seu pedido)
alter table public.request_supporters replica identity full;

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'request_supporters'
  ) then
    execute 'alter publication supabase_realtime add table public.request_supporters';
  end if;
end $$;
