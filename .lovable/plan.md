## Problema

O banner `AdminAnnouncementBanner` (renderizado no `App.tsx` em todas as rotas) não está aparecendo para ninguém — nem para o admin, nem para usuários comuns. Como o componente está corretamente importado e a tabela é consultada com `.eq("active", true)`, o problema está no banco: ou a tabela `admin_announcements` não existe, ou existe mas a query está retornando vazio (sem registro ativo, sem permissão `SELECT`, ou sem grant ao role `anon`/`authenticated`).

## Passo 1 — Rodar este SQL de diagnóstico no SQL Editor

Cole no SQL Editor do Lovable Cloud e me mande o resultado:

```sql
-- 1) A tabela existe?
select table_name from information_schema.tables
where table_schema='public' and table_name='admin_announcements';

-- 2) Quais grants existem?
select grantee, privilege_type from information_schema.role_table_grants
where table_schema='public' and table_name='admin_announcements';

-- 3) Quais policies existem?
select policyname, cmd, roles, qual
from pg_policies where schemaname='public' and tablename='admin_announcements';

-- 4) Há algum aviso ativo gravado?
select id, message, active, created_at from public.admin_announcements
order by created_at desc limit 5;
```

## Passo 2 — SQL de correção (rodar depois do diagnóstico)

Este SQL recria os grants e policies de forma segura, garantindo leitura para `anon` e `authenticated`:

```sql
-- Garantir grants básicos (Supabase normalmente já faz, mas reforçamos)
grant usage on schema public to anon, authenticated;
grant select on public.admin_announcements to anon, authenticated;
grant insert, update, delete on public.admin_announcements to authenticated;

-- Recriar policy de SELECT permissiva e clara
drop policy if exists "anyone can read active announcements" on public.admin_announcements;
create policy "anyone can read active announcements"
on public.admin_announcements
as permissive
for select
to anon, authenticated
using (active = true or public.has_role(auth.uid(), 'admin'));

-- Reforçar Realtime
alter table public.admin_announcements replica identity full;
do $$ begin
  begin
    alter publication supabase_realtime add table public.admin_announcements;
  exception when duplicate_object then null;
  end;
end $$;
```

## Passo 3 — Verificar no app

1. Abrir `/admin`, criar um aviso novo, marcar como **ativo** e salvar.
2. Conferir no SQL Editor:
   ```sql
   select id, message, active from public.admin_announcements where active = true;
   ```
3. Recarregar qualquer página — o banner deve aparecer no topo.
4. Se aparecer pra admin mas não pra deslogado, o problema é o grant ao role `anon` (Passo 2 resolve).
5. Se ainda assim não aparecer, abrirei o console e a aba Network pra ver a resposta exata da chamada Supabase.

## Resultado esperado

Banner global do admin visível para qualquer visitante (logado ou não) em todas as rotas, com botão de fechar persistido por id no `localStorage`.
