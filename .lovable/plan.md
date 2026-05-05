## Por que os slots não estão aparecendo

Os dados existem no banco (96 slots + reservas) e as RLS permitem leitura pública. Confirmado via API direta. O problema está no front:

1. **`Index.tsx`** silencia qualquer erro (`.catch(() => setSlots([]))`) — se a sessão estiver carregando, ou se houver um hiccup, o relógio fica todo "vago" sem feedback.
2. **`Torre.tsx`** dispara o `fetch` antes de a sessão Supabase estar restaurada. Em conexões lentas isso pode bater na RLS antes de o JWT estar pronto e a `profiles` (única tabela `to authenticated`) volta vazia, deixando os intercessores como "Intercessor" — e em alguns navegadores o `select` do `prayer_slots` chega vazio temporariamente.
3. Em mobile (viewport 407px) o relógio da Home fica abaixo do hero — pode parecer que "não tem slot", mas é só rolar. Vou deixar mais óbvio.

## O que fazer

### 1. `src/hooks/useAuth.tsx`
Expor um booleano `ready` que vira `true` somente após `getSession()` resolver. Já existe lógica de auth — só falta sinalizar prontidão.

### 2. `src/lib/prayer-data.ts`
- Em `fetchSlotsWithReservations`, **sempre retornar os 96 slots** mesmo que `slot_reservations` ou `profiles` falhem (já está quase assim, mas vou garantir log + fallback robusto).
- Logar erros no console em vez de silenciar.

### 3. `src/pages/Index.tsx`
- Aguardar `ready` do auth antes de chamar `fetchSlotsWithReservations`.
- Mostrar um placeholder "Carregando a Torre…" enquanto `slots.length === 0` e ainda carregando.
- Trocar `.catch(() => setSlots([]))` por `.catch((e) => { console.error(e); toast.error(...) })`.
- Em mobile, adicionar uma chamada visual ("Role para ver a Torre 24h ↓") no hero para deixar claro que o relógio está logo abaixo.

### 4. `src/pages/Torre.tsx`
- Aguardar `ready` antes do primeiro `load()`.
- Manter o realtime já implementado.

### 5. (Opcional, recomendado) ajustar visual mobile do `PrayerClock`
O relógio é grande; em 407px ocupa toda a tela. Garantir `max-w-[92vw]` e que o card de "Estado da Torre" venha logo abaixo no mobile da página `/torre` (já vem por causa do `lg:grid-cols-...`).

Sem mudanças de banco — só front-end.