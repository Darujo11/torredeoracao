## Objetivo

Quando o usuário tocar em "Marcar como Orado" no painel, o botão deve mudar para verde (estado "orado hoje") com uma animação celebrativa, tornando claro que o dia foi marcado.

## Mudanças

### 1. `src/pages/Dashboard.tsx` — botão "Marcar como Orado"

Estado atual: vira um pill dourado/secondary com texto "Orado hoje".

Novo comportamento quando `prayedToday === true`:
- Cor de fundo verde usando o token `success` já existente no design system (`bg-success/15 text-success border-success/40`).
- Ícone `Check` em verde.
- Animação de entrada quando muda de "não orado" para "orado":
  - `animate-scale-in` (já no tailwind config) no botão inteiro.
  - Pequeno `animate-pulse` no `Check` por ~1s logo após a marcação.
- Manter `cursor-default` e `disabled`.

Implementação: usar uma flag local `justMarked` setada no `markAsPrayed` (true por ~1.2s) para disparar a animação só na transição (e não em todo render quando o usuário recarrega a página já tendo orado).

### 2. Toast

Mantém o `toast.success` atual com mensagem celebrativa.

### 3. Checagem do token `success`

Confirmar (no momento da edição) que `--success` está definido em `index.css` / `tailwind.config.ts`. Se não estiver, adicionar um verde HSL ao design system (não usar classes diretas tipo `bg-green-500`).

## Fora do escopo

- Calendário/grade de dias com células coloridas — pode ser feito numa próxima rodada se você quiser.
- Outras páginas onde houver marcação de oração.
