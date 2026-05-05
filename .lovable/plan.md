## Objetivo
Criar uma página de administração `/admin` (acesso restrito a `admin`) que mostra em tempo real os turnos 🔴 vagos da Torre 24h e permite enviar um aviso/mensagem para mobilizar os membros a cobrirem esses horários. O aviso é entregue como toast em tempo real para todos os usuários conectados (Index, Torre, Dashboard, Pedidos).

## Mudanças no banco (migration)

1. Nova tabela `mobilization_alerts`:
   - `id uuid pk`
   - `author_id uuid → auth.users`
   - `message text not null`
   - `empty_slot_indexes int[] not null default '{}'` (snapshot dos slots vagos no envio)
   - `created_at timestamptz default now()`
2. RLS:
   - `select` público (toasts em tempo real para todos)
   - `insert` apenas para `has_role(auth.uid(),'admin')`
3. Habilitar `replica identity full` + adicionar à publicação `supabase_realtime`.

## Mudanças no código

### `src/hooks/useUserRole.ts` (novo)
Hook simples que carrega os papéis do usuário logado de `user_roles` e expõe `isAdmin`, `loading`. Usado pelo Header e pela rota protegida.

### `src/components/AdminRoute.tsx` (novo)
Variante de `ProtectedRoute` que também exige `isAdmin`. Redireciona para `/` caso contrário.

### `src/pages/Admin.tsx` (novo)
- Carrega slots via `fetchSlotsWithReservations` e calcula a lista de vagos.
- Subscreve `postgres_changes` em `slot_reservations` para recarregar automaticamente.
- Layout:
  - Cabeçalho "Sala de Mobilização" + estatísticas (vagos / cobertos / cobertura %).
  - Grid dos turnos vagos (`HH:MM – HH:MM`) com destaque para os próximos 6 horários.
  - Bloco "Enviar aviso aos intercessores": `Textarea` com mensagem (validada via zod, máx 500 chars) + checkbox "Incluir lista dos turnos vagos na mensagem" + botão **Enviar mobilização**.
  - Histórico dos últimos 10 avisos enviados (mensagem, autor, horário, qtd. de slots no snapshot).
- Ao enviar: `insert` em `mobilization_alerts` com `empty_slot_indexes` snapshot. Toast de sucesso.

### `src/App.tsx`
Adicionar rota `/admin` envolvida por `AdminRoute`.

### `src/components/Header.tsx`
Mostrar link "Admin" apenas quando `isAdmin === true`.

### Listener global de avisos
Criar `src/components/MobilizationListener.tsx` montado dentro de `AuthProvider` em `App.tsx`. Subscreve `INSERT` em `mobilization_alerts` e dispara `toast` longo com a mensagem + lista resumida dos próximos turnos vagos. Ignora avisos cujo `created_at` é anterior ao mount (evita reexibir histórico) e ignora se o autor é o próprio usuário.

### `src/lib/prayer-data.ts`
Adicionar:
- `sendMobilizationAlert({ message, emptySlotIndexes, userId })`
- `fetchRecentAlerts(limit = 10)`

## Como tornar um usuário admin
Após executar a migration, o próprio usuário (ou eu) precisa rodar manualmente um insert em `user_roles` com `role='admin'` para o `user_id` desejado — posso fazer isso depois que você me disser qual e-mail deve ser admin (ou já adicionar para o e-mail logado atualmente).

## Detalhes técnicos
- Realtime: canal único `admin-realtime` para `slot_reservations`; canal global `mobilization-alerts` montado uma vez.
- Validação de mensagem com `zod` (trim, 1–500 chars).
- Estilização seguindo padrão `glass`, `font-serif`, `text-gold` já usado no projeto.
