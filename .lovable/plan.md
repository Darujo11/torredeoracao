## Objetivo

Mostrar o nome do intercessor responsável dentro de cada bloco da grade de 96 turnos em `/torre`.

## Mudança

### `src/pages/Torre.tsx` — bloco do slot
No `<button>` de cada slot, abaixo da linha de horário, substituir o texto atual `"{n} orando"` / `"Vago"` / `"Agora"` por:

- **Coberto** → primeiro nome do 1º intercessor (ex.: `Maria`), truncado com `truncate`. Se houver mais de um, sufixo discreto `+N` (ex.: `Maria +2`).
- **Vago** → continua `Vago`.
- **Agora** → mostra `Agora · Nome` se coberto, senão só `Agora`.

Helper local:
```ts
const firstName = (n: string) => n.trim().split(" ")[0];
```

Tipografia: `text-[11px] font-medium truncate` para o nome (linha separada da label de estado, que vira `text-[10px] uppercase tracking-wider opacity-70`). Mantém as cores atuais por estado (secondary/foreground/muted).

Nada muda em dados, realtime, dialog, PrayerClock ou Dashboard.

## Fora de escopo
- Avatares na grade.
- Listar todos os nomes (continua só o primeiro + contagem).
