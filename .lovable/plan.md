## Objetivo
Transformar a métrica de cobertura em uma convocação prática e dar à home um devocional diário com gatilho de "lido" ao rolar até o fim.

## 1. Convocação: "Turno órfão mais próximo"

Criar um novo card **`OrphanSlotCallout`** que aparece logo acima da grade na página `/torre` (e também na seção de stats da home).

**Lógica (em `src/lib/prayer-data.ts`)**
- Nova função utilitária `findNearestOrphanSlot(slots)`:
  - Calcula o slot atual (`currentSlotIndex()`).
  - Procura, a partir do próximo slot, o primeiro com `intercessors.length === 0`.
  - Retorna `{ slot, minutesUntilStart, isCurrent }`. Se o slot atual já está vago, marca `isCurrent: true` com mensagem "está acontecendo agora".
  - Se nenhum vago nas próximas 6h, retorna `null` (nem todo dia precisa pedir reforço).

**UI do card**
- Tom de urgência sutil: borda `border-destructive/40`, ícone `Clock` pulsando, fundo `bg-destructive/5`.
- Título dinâmico:
  - "Faltam **12 minutos** para o turno **03:15** começar e ele está vago."
  - "O turno **03:15** começou agora e está descoberto."
- Subtítulo curto: "Aceita cobrir? Sua oração de 15 minutos faz diferença."
- Botão primário **"Cobrir este turno"** → abre o mesmo dialog de reserva já existente (reaproveita `setSelected(slot)` na Torre).
- Botão secundário **"Ver outros vagos"** → faz scroll para a grade.
- Auto-atualiza a cada 30s junto com o `nowIndex`.

**Posicionamento**
- Em `/torre`: acima da `<section id="grade-slots">`, só aparece quando há órfão.
- Em `/` (home): substitui/realça o bloco de stats — mantém o "% das muralhas cobertas" mas adiciona o callout abaixo, com botão CTA.

## 2. Devocional do dia na home

Criar componente **`DailyDevotional`** exibido na home antes da seção CTA final.

**Conteúdo**
- Banco local de devocionais em `src/lib/devotionals.ts`: array com `{ verse, reference, title, body }` (5–7 parágrafos cada).
- Seleção determinística pelo dia do ano: `devotionals[dayOfYear % devotionals.length]` — atualiza diariamente sem backend.
- Começamos com ~14 devocionais para cobrir duas semanas de variedade.

**UI**
- Card largo com tipografia serifada, versículo em destaque, corpo rolável dentro de um `max-h-[420px] overflow-y-auto`.
- Cabeçalho mostra a data ("9 de maio · Sábado") e um badge de status: **"Não lido"** (cinza) ou **"Lido hoje ✓"** (verde `flag-green`).
- Microcopy no rodapé: "Role até o fim para marcar como lido."

**Gatilho de "lido"**
- `IntersectionObserver` em uma `<div ref={endRef} />` no fim do conteúdo.
- Quando visível por ≥1.5s, marca como lido.
- Persistência: `localStorage` com chave `devotional:read:YYYY-MM-DD`. Ao virar o dia, volta para "não lido" automaticamente.
- Pequena animação de check + toast discreto: "Devocional de hoje concluído 🙏".
- Sem dependência de auth, sem chamada ao banco — puramente client-side.

## Arquivos afetados

```text
src/lib/prayer-data.ts          (+ findNearestOrphanSlot)
src/lib/devotionals.ts          (novo, dataset local)
src/components/OrphanSlotCallout.tsx   (novo)
src/components/DailyDevotional.tsx     (novo)
src/pages/Torre.tsx             (insere callout acima da grade)
src/pages/Index.tsx             (insere callout no bloco de stats + devocional antes do CTA)
```

## Detalhes técnicos

- O callout reaproveita o estado `selected`/`Dialog` já existente em `Torre.tsx` via uma prop `onCover(slot)`; na home, o botão navega para `/torre?reserve={index}` e a Torre lê o query param para abrir o dialog automaticamente.
- `formatSlotTime` e `currentSlotIndex` já existem — sem novos utilitários de tempo.
- Nenhuma migration de banco. Nenhum dado novo persistido server-side.
- Mantém o design system: tokens semânticos, sem cores hard-coded.
