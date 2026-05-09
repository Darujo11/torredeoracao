## Problema
`prayer_logs.slot_id` é `NOT NULL` no schema, mas o atalho do FAB (e o botão do Dashboard quando não há turno reservado) inserem `slot_id: null` → erro de constraint.

## Solução: tornar `slot_id` opcional + fallback para o slot do horário atual

### 1. Migration (schema)
Tornar `slot_id` nullable em `prayer_logs`:
```sql
alter table public.prayer_logs alter column slot_id drop not null;
```
Justificativa: orações rápidas (atalho do FAB, ou usuário sem turno reservado) ainda devem ser registradas para manter sequência/contagem, sem amarrar a um turno.

### 2. `src/components/MobileTabBar.tsx` — melhorar UX
Antes de inserir, tentar resolver o slot do horário atual:
- Calcular `nowMinutes` e arredondar pra baixo no múltiplo de 15.
- `select id from prayer_slots where start_minutes = X` → usa esse id se existir.
- Caso contrário, insere com `slot_id: null` (agora permitido).

Isso garante que, quando possível, o log fique vinculado ao turno corrente (alimenta dashboards/echo), e nunca falhe.

### 3. Sem mudanças no Dashboard
A lógica atual já tolera `slot_id: null` no insert; só precisava do schema permitir.

## Fora de escopo
- Reescrever `prayer-data.ts` (consultas usam `slot_id` mas todas já filtram por valores válidos).
- UI para escolher manualmente o turno ao orar fora do turno reservado.
