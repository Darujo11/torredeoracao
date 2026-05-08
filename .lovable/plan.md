## Objetivo

Na grade de turnos da Torre, o **slot reservado pelo usuário logado** deve ficar com o **verde bandeira** (em vez da borda dourada que está hoje). O verde bandeira sai do estado de "flash temporário" e passa a ser o destaque permanente do "meu turno".

## Mudanças

### `src/pages/Torre.tsx`

No bloco do botão da grade, ajustar a hierarquia visual:

1. **`isMine` (turno do usuário logado)** — destaque permanente em verde bandeira:
   ```
   border-flag-green bg-flag-green/15 ring-2 ring-flag-green/70
   shadow-[0_0_18px_hsl(var(--flag-green)/0.45)]
   ```
   Texto do horário em `text-flag-green`. Selo "meu" no canto também em `text-flag-green`.

2. **`isFlash` (flash ao orar)** — mantém o verde bandeira mais forte/saturado já existente, mas só por ~2.5s:
   ```
   border-flag-green bg-flag-green ring-2 ring-flag-green text-flag-green-foreground
   shadow-[0_0_28px_hsl(var(--flag-green)/0.7)] animate-pulse-glow
   ```

3. **Hierarquia (precedência)**: `isFlash` > `isNow` (ouro/secondary do horário atual) > `isMine` > `covered` > vago.
   - Assim o "agora" continua dourado (sinaliza o turno em andamento globalmente), e "meu" fica verde bandeira nos demais horários do usuário.
   - Se o slot atual também for meu, prevalece o destaque "agora" (dourado) — para não perder o sinal de "está acontecendo agora".

### Sem mudanças

- Token `--flag-green` já existe.
- `mySlotIds` já é populado no `load()`.
- Dashboard segue como está (horário em verde bandeira ao marcar como orado).

## Fora do escopo

- Mudar o esquema "coberto/vago" dos demais slots.
- Aplicar verde bandeira em outras telas.
