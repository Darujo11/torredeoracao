## Objetivo

Na página **Torre** (`/torre`):

1. Quando alguém **marcar como orado**, o quadrado correspondente na grade de turnos pisca em verde com animação celebrativa (e fica em estado "orado hoje" mais saturado por um tempo curto).
2. O turno do **usuário logado** ganha uma **borda dourada** destacada na grade, para ele encontrar facilmente o seu slot.

## Mudanças

### 1. `src/pages/Torre.tsx` — destaque do slot do usuário logado

- Calcular `mySlotIds: Set<string>` a partir de `slots[].intercessors` cruzando com `user.id`. Como hoje `intercessors` só tem `id` (do `slot_reservations`) e `name`, vamos:
  - Buscar uma vez (em paralelo com `load`) `slot_reservations` do `user.id` → guardar `mySlotIds` por `slot_id`.
- Na grade, quando `mySlotIds.has(s.id)`:
  - Adicionar `ring-2 ring-secondary/80 shadow-[0_0_18px_hsl(var(--secondary)/0.45)]` por cima do estilo atual (sem quebrar o destaque "agora").
  - Pequeno selo "Meu turno" (texto `text-[9px] uppercase tracking-wider text-secondary`) no canto.

### 2. `src/pages/Torre.tsx` — animação verde ao marcar como orado

Já existe um listener realtime para `prayer_logs` (INSERT). Vamos reaproveitá-lo:

- Manter um `flashSlotIds: Set<string>` em `useState`.
- No handler do INSERT em `prayer_logs`, descobrir o `slot_id` do orador:
  - Opção simples: o payload do `prayer_logs` já traz `slot_id` se existir; senão, achar o slot pelo `user_id` em `slot_reservations` (cache local de `slotByUser`).
- Adicionar o `slot_id` ao `flashSlotIds` por ~2.5s, depois remover.
- Também disparar o flash localmente (mesmo fluxo) quando o **próprio usuário** marca como orado — para isso, expor um pequeno helper na página ou simplesmente confiar no realtime (que também notifica o próprio cliente; se o filtro atual ignora o próprio user, removemos esse `return` para que o flash aconteça, mas mantemos o toast só para os outros).

Na grade, quando `flashSlotIds.has(s.id)`:
- `bg-success/30 border-success ring-2 ring-success animate-pulse-glow` por cima.
- Um overlay com ícone `Check` (lucide) `animate-scale-in` no centro do bloco por ~1s.
- Após o flash, o slot volta ao estado normal (continua "coberto" verde clarinho como já é hoje).

### 3. Tokens / animações

- Confirmar que `--success` e `animate-pulse-glow` / `animate-scale-in` existem em `index.css` / `tailwind.config.ts` (já usados na página). Nada novo a criar.
- Sem cores hardcoded — só tokens semânticos.

## Fora do escopo

- Página `Dashboard` (já tratada antes).
- Persistir histórico visual de "quem orou hoje" na grade após o flash (a coluna continua só mostrando quem é o intercessor reservado).
- Calendário de dias.

## Detalhes técnicos

- Cache `slotByUser: Map<userId, slotId>` montado a partir de `slot_reservations` no `load()` para resolver rapidamente o slot do orador no evento realtime.
- `mySlotIds` recomputado dentro de `load()` a partir do mesmo fetch.
- `setTimeout` para limpar `flashSlotIds` deve ser guardado em ref e limpo no unmount.
