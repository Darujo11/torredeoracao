# Restringir mural ao dono do slot atual

## Objetivo
"Estou orando agora" só pode ser clicado pelo intercessor que reservou o slot de 15min vigente.

## Mudanças em `src/components/PrayingNowMural.tsx`

1. **Buscar se sou dono do slot atual** sempre que `user.id` ou `slotIdx` mudar:
   ```ts
   supabase.from("prayer_slots").select("id").eq("slot_index", slotIdx).maybeSingle()
   // depois
   supabase.from("slot_reservations").select("id")
     .eq("slot_id", slot.id).eq("user_id", user.id).maybeSingle()
   ```
   Guardar em `isOwner: boolean`.

2. **Comportamento do CTA "Estou orando agora"**:
   - Se `!user`: toast pede login (igual hoje).
   - Se logado mas `!isOwner`: botão fica `disabled` com aparência atenuada e tooltip "Este horário não é seu. Reserve um slot na agenda."; ao tentar clicar (via toast trigger separado para acessibilidade), exibir toast informativo com ação "Ver agenda" que navega para `#agenda` da Torre.
   - Se `isOwner`: comportamento atual (entra direto).

3. **Auto opt-in**: só aplicar `setIAmIn(true)` automaticamente do `OPT_IN_KEY` se `isOwner === true`. Caso contrário, força `setIAmIn(false)` e remove a chave.

4. **Curtidas e comentários** continuam disponíveis para qualquer usuário logado (não muda).

## Detalhes
- Sem alteração de schema, sem nova dependência.
- A query de ownership roda 1x por mudança de slot/user — leve.
- Mensagem do estado vazio também muda quando o usuário logado não é dono: "Este turno é de outro intercessor. Reserve seu horário na agenda."
