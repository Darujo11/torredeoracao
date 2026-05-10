# Corrigir broadcast de likes/comentários do mural

## Causa
Em `PrayingNowMural.tsx`, `broadcastRef.current?.send(...)` é chamado sem aguardar o canal atingir o estado `SUBSCRIBED`. O remetente vê suas próprias mensagens porque `broadcast.self = true` ecoa localmente, mas os outros clientes só recebem se o `send` foi de fato roteado pelo servidor Realtime — o que exige canal já assinado e retorna `"ok" | "timed out" | "error"`.

## Mudanças (`src/components/PrayingNowMural.tsx`)

1. **Estado `broadcastReady`** (`useState(false)`), resetado em cada troca de `slotIdx`.
2. No `useEffect` do canal `mural:slot:{slotIdx}`:
   - Trocar `channel.subscribe()` por `channel.subscribe((status) => { if (status === "SUBSCRIBED") setBroadcastReady(true); })`.
   - Limpar `setBroadcastReady(false)` no cleanup.
3. Tornar `toggleLike` e `sendComment` `async` e:
   - Bloquear se `!broadcastReady` com toast `"Conectando ao mural… tente de novo em instantes."`
   - Usar `await broadcastRef.current.send({...})` e checar retorno; se diferente de `"ok"`, `toast.error("Falha ao enviar, verifique sua conexão.")` e (no comment) reverter `setDraft`/cooldown.
4. Desabilitar visualmente o botão de enviar comentário e o coração enquanto `!broadcastReady` (com `disabled` + opacity).
5. Pequeno log `console.warn` quando `send` falhar, para facilitar debug futuro.

## Não muda
- Schema, tabelas, escopo (segue efêmero por slot).
- Regra de dono do slot, presença, perfil.
- UI fora desses controles.

## Verificação
Após aplicar, abrir duas abas (uma logada como dono do slot atual, outra como outro usuário logado) e confirmar que likes e comentários aparecem em ambas em tempo real.
