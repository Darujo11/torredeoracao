## Objetivo

Após marcar como orado no Dashboard, mostrar um botão **"Desfazer"** por alguns segundos. Se o usuário clicar:
- o log inserido em `prayer_logs` é deletado;
- a animação verde do slot na Torre é cancelada (e o flash some imediatamente);
- contadores (streak, total, "orei hoje") voltam ao estado anterior.

## Mudanças

### 1. Migração: política de DELETE em `prayer_logs`

Hoje só existem policies de SELECT/INSERT "own". Para o desfazer funcionar com RLS, criar:

```sql
create policy "logs delete own" on public.prayer_logs
  for delete to authenticated
  using (user_id = auth.uid());
```

### 2. `src/pages/Dashboard.tsx` — fluxo de desfazer

- Em `markAsPrayed`, após o `insert`, capturar o `id` retornado (`.select("id").single()`).
- Guardar `lastLog: { id: string; slotId: string | null; expiresAt: number } | null` em `useState`.
- Iniciar timer de **8 segundos** que limpa `lastLog` (janela de desfazer).
- Renderizar, ao lado/embaixo do botão "Marcar como Orado", um chip/botão **"Desfazer"** com contador regressivo enquanto `lastLog` estiver ativo. Estilo discreto: `variant="outline"` + `text-muted-foreground` + ícone `Undo2`.
- Handler `undoMarkAsPrayed`:
  - `supabase.from("prayer_logs").delete().eq("id", lastLog.id)`;
  - `toast("Marcação desfeita")`;
  - `window.dispatchEvent(new CustomEvent("prayer:flash-cancel", { detail: { slotId: lastLog.slotId } }))`;
  - `setLastLog(null)`, `setJustMarked(false)`, `await loadAll()`.

### 3. `src/pages/Torre.tsx` — cancelar flash

Adicionar listener para `"prayer:flash-cancel"` que:
- Limpa o timer em `flashTimers.current.get(slotId)`;
- Remove `slotId` de `flashSlotIds`.

### 4. Realtime (opcional, mesma página)

Estender o handler de `prayer_logs` para também escutar `event: "DELETE"` e cancelar o flash do `slot_id` correspondente, para o caso de o desfazer vir de outra aba do mesmo usuário. (Lembrando: `replica identity full` já está ligado, então o `payload.old` traz `slot_id`.)

## Detalhes técnicos

- O contador regressivo no botão usa um `useEffect` com `setInterval(1000)` enquanto `lastLog` existir.
- A janela é exclusivamente client-side (timer no estado). Se o usuário recarregar a página, o desfazer some — comportamento aceitável e simples.
- Mantemos o toast de sucesso atual; o "Desfazer" é um botão separado (não dentro do toast) para não depender do tempo de vida do toast.

## Fora do escopo

- Desfazer a partir de outras telas (só Dashboard, onde a marcação acontece).
- Histórico/lista de marcações recentes com desfazer em massa.
