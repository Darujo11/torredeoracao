## Objetivo

Quando alguém clica **"Marcar como orado"**, o slot correspondente fica **verde bandeira na grade da Torre para toda a comunidade** (não só para quem orou) — e permanece visível pelo resto do dia.

Hoje o realce verde só aparece no próprio navegador via `window.dispatchEvent("prayer:flash-slot")` (1,4s) e o estado "meu" verde é local. Não há nada no banco que sinalize "este slot já foi orado hoje" para os demais.

## Mudanças

### 1. Banco — expor slots orados hoje sem vazar `user_id`

A tabela `prayer_logs` tem RLS `logs read own`. Para que a comunidade veja, criar uma **view pública** (segura) com apenas `slot_id` e a data, sem `user_id`:

```sql
create or replace view public.prayed_slots_public
with (security_invoker = true) as
select slot_id, prayed_at::date as prayed_date
from public.prayer_logs;

grant select on public.prayed_slots_public to authenticated, anon;
```

Como `prayer_logs` tem RLS apenas para o próprio user, a view com `security_invoker` não devolveria dados de outros. Solução: usar `security_invoker = false` (executa como dono) **e** garantir que a view nunca expõe `user_id`. Migração final:

```sql
create or replace view public.prayed_slots_public as
select slot_id, prayed_at
from public.prayer_logs;

alter view public.prayed_slots_public set (security_invoker = off);
grant select on public.prayed_slots_public to authenticated, anon;
```

A view só projeta `slot_id` + `prayed_at` — nenhum `user_id` é exposto.

### 2. `src/lib/prayer-data.ts` — nova função

```ts
export async function fetchPrayedSlotIdsToday(): Promise<Set<string>>;
```

- Calcula meia-noite local (`startOfDay`) → ISO.
- `select slot_id from prayed_slots_public where prayed_at >= startOfDay`.
- Retorna `Set<string>`.

### 3. `src/pages/Torre.tsx` — estado + realtime + render

- Novo state `prayedSlotIds: Set<string>`.
- Carregar via `fetchPrayedSlotIdsToday()` no mount, junto dos slots.
- Recarregar via realtime já existente em `prayer_logs` (canal novo, escutando `INSERT` e `DELETE`).
- Render no botão da grade (linhas 245-261):
  - Adicionar `const isPrayed = prayedSlotIds.has(s.id);`
  - Quando `isPrayed && !isNow && !isFlash`: aplicar classes verde-bandeira (mesmo visual hoje aplicado para `isMine`):
    `border-flag-green bg-flag-green/15 ring-2 ring-flag-green/70 shadow-[0_0_18px_hsl(var(--flag-green)/0.45)]`
  - Texto do horário em `text-flag-green`.
  - Pequeno ícone ✓ (Check) discreto no canto inferior direito (não animado, distinto do flash de 1,4s).
- A label "meu" fica como está; quando o slot é meu **e** já orei, mantém o verde (mesmo tom).

### 4. Legenda da grade

Adicionar item à legenda em Torre (linha 231-235):
- "Agora" (gold) — já existe
- "Coberto" (success) — já existe
- **"Orado hoje" (flag-green)** — novo
- "Vago" (destructive) — já existe

### 5. Dashboard — desfazer

`prayer:flash-cancel` (Undo2) já remove o flash local. Como o slot agora também fica verde via banco, ao desfazer (`DELETE` do log) o realtime deve atualizar `prayedSlotIds` em todos os clientes — funciona automaticamente.

## Fora do escopo

- Mostrar **quem** orou no slot (poderia listar nomes — mas exigiria expor `user_id` na view, fere privacidade atual).
- Histórico de dias anteriores (a view tem `prayed_at`, dá pra filtrar; UI fica para depois).
- Notificação "alguém orou no seu slot".

## Riscos / decisões

- A view executa com privilégios do dono (`security_invoker = off`), então **bypassa RLS de prayer_logs**. Mitigação: a view só seleciona `slot_id` + `prayed_at`, nunca `user_id`. Permissão `select` dada apenas a `authenticated` (posso retirar `anon` se preferir).
- Uma pessoa pode marcar várias vezes no mesmo slot/dia — a view pode retornar duplicatas; o `Set` no front já desduplica.
