## Bug 1 — "Preciso escolher um turno" mesmo após reservar

**Causa:** Em `src/components/MobileTabBar.tsx`, o estado `hasReservation` é carregado uma vez no mount e só é re-consultado quando `pathname` muda. Quando o usuário reserva um slot na própria página `/torre` e em seguida toca no FAB central "Orar", o estado continua `false` (cache) e o toast pede para reservar um turno.

Além disso, `Torre.tsx` (função `reserve`) não emite nenhum evento global avisando que uma reserva foi criada.

**Correção:**
1. Em `src/pages/Torre.tsx`, após `reserveSlot(...)` bem-sucedido, disparar `window.dispatchEvent(new CustomEvent("reservation:changed"))`.
2. Em `src/components/MobileTabBar.tsx`:
   - Adicionar um `useEffect` que escuta `"reservation:changed"` e chama `checkToday()`.
   - Em `handleQuickPray`, **sempre re-checar** `userHasAnyReservation(user.id)` antes de bloquear (não confiar no cache), garantindo que o usuário recém-cadastrado que acabou de reservar veja o estado atualizado.

## Bug 2 — Mesmo usuário pode se inscrever várias vezes no mesmo turno

**Causa:** A `unique (slot_id, user_id, weekday)` em `public.slot_reservations` não previne duplicatas quando `weekday IS NULL` (o cliente sempre insere sem `weekday`), pois NULLs não são considerados iguais pelo PostgreSQL. Os dados em produção já mostram duplicatas (ex.: `a494b0bb...` reservado 4× pelo mesmo usuário).

**Correção (migração de schema):**
1. Criar migração que:
   - Remove duplicatas existentes mantendo apenas a primeira por `(slot_id, user_id)`.
   - Cria índice único parcial: `create unique index slot_reservations_user_slot_unique on public.slot_reservations (slot_id, user_id) where weekday is null;`
2. Em `src/lib/prayer-data.ts`, dentro de `reserveSlot`, capturar erro de duplicidade do Postgres (código `23505`) e lançar uma mensagem amigável: "Você já reservou este turno." Em vez de erro genérico.

## Arquivos afetados

- `src/pages/Torre.tsx` — dispatch do evento após reservar.
- `src/components/MobileTabBar.tsx` — listener + re-check no clique.
- `src/lib/prayer-data.ts` — tratamento do erro de duplicidade em `reserveSlot`.
- Nova migração Supabase — limpeza de duplicatas + índice único parcial.
