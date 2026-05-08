## Objetivo

Quando o slot pisca como "orado" na grade da Torre, o fundo deve ficar **verde bandeira** (verde vivo, saturado) — em vez do verde sálvia atual do token `success`.

## Mudanças

### 1. Novo token `flag-green` no design system

Em `src/index.css` (`:root` e `.dark`):
```css
--flag-green: 140 70% 38%;            /* verde bandeira vivo */
--flag-green-foreground: 0 0% 100%;
```

Em `tailwind.config.ts`, adicionar dentro de `colors`:
```ts
"flag-green": {
  DEFAULT: "hsl(var(--flag-green))",
  foreground: "hsl(var(--flag-green-foreground))",
},
```

### 2. `src/pages/Torre.tsx` — usar `flag-green` no estado de flash

No bloco do botão da grade, substituir as classes do estado `isFlash`:
- de: `border-success bg-success/30 ring-2 ring-success shadow-[0_0_24px_hsl(var(--success)/0.6)] animate-pulse-glow`
- para: `border-flag-green bg-flag-green ring-2 ring-flag-green text-flag-green-foreground shadow-[0_0_28px_hsl(var(--flag-green)/0.7)] animate-pulse-glow`

E também:
- O texto do horário no estado flash passa a usar `text-flag-green-foreground` (branco) em vez de `text-success`, para contrastar com o fundo cheio.
- O ícone `Check` do overlay vira `text-flag-green-foreground` com leve drop-shadow escuro.

Restante do efeito (duração ~2.5s, `animate-scale-in` no Check, disparo via realtime + evento `prayer:flash-slot`) permanece igual.

## Fora do escopo

- Mudar o verde "coberto" padrão da grade (continua sálvia/`success`).
- Mudar o verde do botão "Marcar como Orado" do Dashboard.
