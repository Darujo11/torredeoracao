## Objetivo

Tirar o relógio circular da página inicial (`/torre`) e colocá-lo no Painel (`/dashboard`), exibindo os nomes dos intercessores diretamente nos slots do círculo.

## Mudanças

### 1. `src/pages/Torre.tsx`
- Remover o `PrayerClock` da home. Manter somente a grade de 96 turnos (já é o foco principal) com o slot atual destacado.
- O `<aside>` "Estado da Torre" + "Legenda" sobe para ficar ao lado da grade (ou logo abaixo em telas pequenas), substituindo o layout atual `lg:grid-cols-[1fr_320px]` que hoje usa o relógio.
- Remover import não utilizado de `PrayerClock`.

### 2. `src/pages/Dashboard.tsx`
- Carregar os slots com reservas via `fetchSlotsWithReservations()` (estado `slots`) e ouvir realtime de `slot_reservations` para manter atualizado.
- Adicionar uma nova seção "Círculo de Oração 24h" acima de "Meus turnos", renderizando `<PrayerClock slots={slots} onSelect={...} />`.
- Ao clicar num setor abrir um `Dialog` simples com o horário e a lista de intercessores daquele turno (mesmo padrão usado na Torre, mas read-only — sem reservar).

### 3. `src/components/PrayerClock.tsx` — exibir nomes nos slots
- Para cada setor coberto, renderizar um `<text>` SVG com o **primeiro nome** do primeiro intercessor, posicionado no raio médio `(rInner+rOuter)/2`, rotacionado tangencialmente ao setor para acompanhar o arco.
- Truncar para ~7 caracteres (cabe pouco em cada fatia de 3.75°). Tamanho `text-[7px]`, `fill-foreground`, `pointer-events-none`.
- Slots vagos não recebem texto. O slot "agora" recebe o nome em `fill-secondary-foreground` para contraste sobre o dourado.
- Se houver mais de 1 intercessor, adicionar sufixo `+N` discreto.
- O painel central continua mostrando "Orando agora" com o nome completo do intercessor atual (sem mudança).

### Detalhes técnicos

- Posicionamento do texto:
  ```text
  midAngle = ((index + 0.5) / 96) * 2π - π/2
  rMid     = (rInner + rOuter) / 2   // ~207
  x = cx + rMid·cos(midAngle)
  y = cy + rMid·sin(midAngle)
  rotationDeg = midAngle·180/π + 90  // tangente ao arco
  ```
- Helper local `firstName(name)` → `name.split(" ")[0].slice(0, 7)`.
- Nenhum schema de dados muda.

## Fora de escopo
- Reservar turno a partir do Dashboard (apenas visualização).
- Realtime de `prayer_logs` no Dashboard.
- Mudanças em rotas.
