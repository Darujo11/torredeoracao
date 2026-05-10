## Objetivo

Adicionar uma animação sutil de "energia fluindo" no fundo de todo o app — orbes dourados/azulados que se movem lentamente atrás do conteúdo, sem distrair da leitura.

## Implementação

**1. Componente novo `src/components/AuroraBackground.tsx`**

- Renderiza um `<div>` `fixed inset-0 -z-10 pointer-events-none overflow-hidden` que fica atrás de tudo (o `body` já tem `bg-gradient-night` por baixo).
- Dentro, 3 "blobs" `absolute` com:
  - Cores: `hsl(var(--secondary) / 0.18)` (dourado), `hsl(222 60% 40% / 0.18)` (azul aurora), `hsl(43 60% 60% / 0.12)` (dourado claro).
  - Tamanho grande (`w-[40rem] h-[40rem]`), `rounded-full`, `blur-3xl`, `mix-blend-screen`.
  - Cada um com posição inicial diferente (top-left, bottom-right, center).
- Um overlay `noise`/grão opcional via `bg-[radial-gradient(...)]` muito fraco para textura.
- `prefers-reduced-motion: reduce` desliga as animações (orbes ficam estáticos).

**2. Keyframes em `tailwind.config.ts`**

Adicionar 3 animações longas (20–35s) `ease-in-out infinite alternate`:
- `aurora-drift-1`: translate (-10%,-5%) → (12%, 8%) + scale 1 → 1.15.
- `aurora-drift-2`: translate (8%, 10%) → (-12%, -6%) + scale 1.1 → 0.95.
- `aurora-drift-3`: translate (0%, -8%) → (6%, 10%) + scale 1 → 1.2.

Períodos diferentes (24s/30s/36s) para criar efeito orgânico não-repetitivo.

**3. Montagem global**

Em `src/App.tsx`, dentro do `<TooltipProvider>` antes das rotas, renderizar `<AuroraBackground />` uma vez. Como é `fixed -z-10`, fica atrás de todo conteúdo de todas as rotas.

## Cuidados

- `pointer-events-none` para não interceptar cliques.
- `-z-10` + `position: fixed` para nunca aparecer acima de modais (que usam z alto).
- Opacidade total controlada (~0.18) para ficar "sentido, não visto".
- Respeita `prefers-reduced-motion` via classe `motion-reduce:animate-none`.
- Não muda o fundo base (`--gradient-night`) — apenas sobrepõe.

## Arquivos

- Novo: `src/components/AuroraBackground.tsx`.
- Editar: `tailwind.config.ts` (3 keyframes + 3 animations).
- Editar: `src/App.tsx` (montagem do componente).

## Verificação

- Em qualquer rota (`/torre`, `/biblia`, `/perfil`): ao olhar fixo, percebe orbes dourados/azuis se movendo devagar.
- Conteúdo legível, sem flicker.
- Cliques e seleção de texto funcionam normalmente.
- DevTools → Rendering → Emulate `prefers-reduced-motion`: orbes ficam parados.
