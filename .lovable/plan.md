## Status

Esse efeito **já foi implementado** no turno anterior em `src/pages/Torre.tsx`. Confirmando o que está no ar:

- Estado `flashSlotIds: Set<string>` com timers (`flashTimers` em `useRef`) e helper `flashSlot(slotId)` que adiciona o id, agenda remoção em ~2.5s e limpa no unmount.
- Listener realtime de `prayer_logs` (INSERT) chama `flashSlot(row.slot_id)` para qualquer oração registrada — inclusive a sua, porque o `return` cedo só pula o **toast** para o próprio usuário, não o flash.
- Na grade, quando `flashSlotIds.has(s.id)`:
  - bloco fica `border-success bg-success/30 ring-2 ring-success shadow-[0_0_24px_hsl(var(--success)/0.6)] animate-pulse-glow`
  - overlay com ícone `Check` em `text-success` com `animate-scale-in` no centro
  - texto do horário também muda para `text-success`

## Como testar

1. Estar logado em `/torre`.
2. Marcar como orado no Dashboard (ou em qualquer ponto que insira em `prayer_logs`).
3. Voltar à Torre — o slot do horário registrado pisca verde por ~2.5s com o check.

## Possíveis ajustes (se você quiser algo diferente)

- **Duração**: hoje 2.5s. Posso aumentar/diminuir.
- **Intensidade**: hoje pulsa (`animate-pulse-glow`) + check grande. Posso deixar mais sutil (só fade-in verde) ou mais festivo (confete/scale maior).
- **Disparo local imediato**: hoje depende do realtime ecoar de volta. Se houver atraso, dá para chamar `flashSlot` direto no botão "Marcar como Orado" do Dashboard via um pequeno evento global ou ao reabrir a Torre.

Me diga qual desses ajustes você quer e eu aplico — ou, se o comportamento atual já está bom, é só testar.
