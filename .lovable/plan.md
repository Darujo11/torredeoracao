## Objetivo

No Dashboard, quando o usuário marca como orado, o horário do "Seu próximo turno" (`next.startMinutes`) ganha o mesmo destaque verde bandeira do flash da Torre, sinalizando visualmente que aquele turno foi orado hoje.

## Mudanças

### `src/pages/Dashboard.tsx`

No bloco `Seu próximo turno`, onde hoje renderiza:
```tsx
<h2 className="font-serif text-5xl text-gold mb-2">{formatSlotTime(next.startMinutes)}</h2>
```

Trocar por uma versão condicional:
- Quando `prayedToday === true`:
  - Cor do horário: `text-flag-green` (token já adicionado).
  - `drop-shadow-[0_0_18px_hsl(var(--flag-green)/0.55)]` para brilho sutil.
  - Quando `justMarked === true` adicional: `animate-scale-in` + um pequeno badge `<Check>` em `text-flag-green` ao lado do horário.
- Quando ainda não orado: mantém `text-gold` atual.

Também:
- Substituir o subtítulo "em aproximadamente X minutos" por "Turno orado hoje 🔥" quando `prayedToday`, mantendo `text-flag-green/80`.
- O botão "Orado hoje" continua como está (ele já tem seu próprio estilo com token `success`); não mexemos para não duplicar verde.

Reverter automaticamente quando o usuário clicar em "Desfazer" — como o realce depende de `prayedToday`, e `loadAll()` é chamado no undo, o highlight some sozinho.

## Fora do escopo

- Mudar a cor do botão "Orado hoje" para verde bandeira.
- Highlight em outros lugares (lista de turnos reservados, etc.).
