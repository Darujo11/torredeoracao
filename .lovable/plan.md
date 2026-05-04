# Tornar "Marcar como Orado" funcional

## Problema
O botão no Dashboard não tem `onClick` — é puramente decorativo. Os números (sequência, total, pedidos apoiados, próximo turno) também são fakes.

## O que será feito

1. **Botão "Marcar como Orado"** (`src/pages/Dashboard.tsx`)
   - Ao clicar, registra uma oração em `prayer_logs` com `user_id` e `prayed_at = now()`
   - Toast de sucesso / erro
   - Desabilita durante o envio
   - Se o usuário não estiver logado, redireciona para `/login`

2. **Estatísticas reais**
   - "Sequência atual": usar `fetchUserStreak(user.id)` (já existe)
   - "Total de orações": `count` em `prayer_logs` do usuário
   - "Pedidos apoiados": `count` em `request_supporters` do usuário
   - Recarregar após cada clique no botão

3. **Próximo turno real**
   - Buscar `slot_reservations` do usuário, juntar com `prayer_slots` e calcular o próximo a partir de agora
   - Se não houver turno, mostrar "Nenhum turno reservado" com link para `/torre`

4. **RLS**
   - Garantir policy de INSERT em `prayer_logs` permitindo `auth.uid() = user_id`
   - Criar via migration se faltar

## Resultado
Ao tocar em "Marcar como Orado", a oração é gravada, a sequência e o total se atualizam na hora.