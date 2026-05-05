## Objetivo
Ao abrir a página inicial (`/`), o usuário deve cair direto na grade de slots da Torre, com o bloco do horário atual visualmente destacado e em foco na tela.

## Estado atual
- `/` já redireciona para `/torre` (App.tsx).
- `Torre.tsx` mostra o relógio circular `PrayerClock` (que já marca o slot atual em dourado + `animate-pulse-glow`) e, abaixo, uma lista "Turnos que aguardam um intercessor" filtrada apenas pelos vagos (12 itens).
- Não existe hoje uma **grade completa dos 96 slots** com o bloco atual destacado em destaque.

## Mudanças

### 1. `src/pages/Torre.tsx` — nova grade de slots como elemento principal
- Importar `currentSlotIndex` de `@/lib/prayer-data` e manter um state `nowIndex` atualizado a cada 30s (mesmo padrão do `PrayerClock`).
- Adicionar uma seção **"Grade de turnos (24h)"** logo abaixo do título da página (acima do relógio circular), com os 96 slots renderizados como cards numa grade responsiva: `grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12`.
- Cada card mostra o horário (`formatSlotTime`) e estado (Coberto / Vago / Você). Estilo:
  - **Atual** (`slot.index === nowIndex`): borda dourada + `bg-gradient-gold/20`, `animate-pulse-glow`, badge "Agora", `ring-2 ring-secondary`.
  - **Coberto**: `bg-success/10 border-success/30`.
  - **Vago**: `bg-destructive/10 border-destructive/30`.
- Cada card é clicável e abre o mesmo `Dialog` de reserva já existente (`setSelected(slot)`).
- Adicionar `id="grade-slots"` na seção e um `ref` no card do slot atual; em `useEffect` (após `slots` carregarem), fazer `currentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })` para que ao entrar na página o bloco do horário atual fique centralizado na viewport.
- Remover (ou manter abaixo, como secundária) a listagem "Turnos que aguardam um intercessor" — proponho **remover**, pois a nova grade já cobre esse caso e evita duplicação. Confirme se prefere manter.
- O relógio circular `PrayerClock` continua existindo, mas movido para baixo da grade (ou mantido como aside lateral em telas grandes — proponho mantê-lo como aside `lg:` à direita da grade, e em telas menores ele aparece abaixo).

### 2. Sem mudanças em `App.tsx`
A rota `/` já redireciona para `/torre`.

### 3. Sem mudanças em `PrayerClock.tsx`
Ele já destaca o slot atual.

## Detalhes técnicos
- O scroll automático precisa rodar apenas uma vez após o primeiro `load()` bem-sucedido (guard com um `useRef<boolean>` `didScroll`), para não puxar a tela do usuário a cada `realtime reload`.
- O `nowIndex` fica em state local na `Torre`, atualizado por `setInterval(..., 30000)`; assim o destaque "anda" ao longo do dia sem recarregar dados.
- Acessibilidade: cada card é um `<button>` com `aria-label` descritivo (ex.: `"Turno 14:30 – 14:45, vago. Reservar."`).

## Fora de escopo
- Não mexer em `Index.tsx` (já não é mais usado em rota nenhuma).
- Não alterar lógica de reserva nem realtime.
