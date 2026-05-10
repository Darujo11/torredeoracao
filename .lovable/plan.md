## Sistema de curtidas nos pedidos

Adicionar uma ação **Curtir/Descurtir** (separada de "Orar") em cada `PedidoCard`, com contagem agregada e sincronização em tempo real via Supabase Realtime.

### 1. Banco de dados — nova migração

Arquivo: `supabase/_pending_apply/2026_05_10_prayer_request_likes.sql`

- Tabela `public.prayer_request_likes`:
  - `id uuid pk`
  - `request_id uuid` → `prayer_requests(id) on delete cascade`
  - `user_id uuid` → `auth.users(id) on delete cascade`
  - `created_at timestamptz default now()`
  - `unique (request_id, user_id)` — 1 curtida por usuário por pedido (toggle = insert/delete)
- RLS:
  - `select`: público (`true`)
  - `insert`: autenticado, `auth.uid() = user_id`
  - `delete`: autenticado, `auth.uid() = user_id` (para descurtir)
- `replica identity full` + adicionar à publicação `supabase_realtime`.

### 2. Camada de dados — `src/lib/prayer-data.ts`

- Estender `PrayerRequest` com:
  - `likesCount: number`
  - `likedByMe: boolean` (preenchido se houver `userId` na chamada)
- Atualizar `fetchPrayerRequests(currentUserId?: string)`:
  - Buscar `prayer_request_likes` para todos os `ids` em uma query (`request_id, user_id`).
  - Agregar `likesCount` por pedido.
  - Marcar `likedByMe` quando `user_id === currentUserId`.
- Novas funções:
  - `likeRequest(requestId, userId)` → insert (idempotente: ignora violação de unique).
  - `unlikeRequest(requestId, userId)` → delete por `(request_id, user_id)`.

### 3. UI — `src/components/pedidos/PedidoCard.tsx`

- Nova prop `onToggleLike(id: string)`.
- Adicionar botão **Curtir** na barra de ações (ao lado de "Orar"/"Comentar"/"Compartilhar"):
  - Ícone `Heart` (lucide-react). Quando curtido: preenchido + cor `text-secondary`; quando não: contorno + `text-foreground/80`.
  - Label: "Curtido" / "Curtir".
  - Microanimação: `animate-scale-in` no clique (mesma técnica do `pulse` de "Orar").
- Mostrar contagem de curtidas na linha de "Counters" (ao lado do contador de oraram/comentários):
  - Ex.: `{likesCount} curtida(s)`.
- Layout responsivo: as 4 ações dividem `flex-1` (já é o padrão atual).

### 4. Página — `src/pages/Pedidos.tsx`

- Estado local `myLikes: Set<string>` (carregado a partir do `fetchPrayerRequests(user.id)`, derivado de `likedByMe`).
- `toggleLike(id)`:
  - Optimistic update: alterna `myLikes` e ajusta `likesCount` no card.
  - Chama `likeRequest` ou `unlikeRequest`. Em erro: reverte e exibe toast.
  - Se não logado: redireciona para `/login`.
- Realtime: estender o canal existente `pedidos_feed_changes` com:
  - `INSERT` em `prayer_request_likes` → incrementa `likesCount`; ignora se for o próprio `user_id` (já tratado otimisticamente).
  - `DELETE` em `prayer_request_likes` → decrementa `likesCount`; ignora se próprio.

### Fora do escopo

- Não alterar lógica de "Orar" (`request_supporters`) nem comentários.
- Não criar lista de "quem curtiu" (apenas contagem). Pode ser adicionada depois se desejado.
- Sem notificações para o autor.

### Detalhes técnicos

- Toggle = INSERT/DELETE (não soft-delete) para manter contagem precisa via `count`.
- Unique `(request_id, user_id)` evita duplicatas em cliques rápidos; o `likeRequest` ignora erro de violação (`23505`) para idempotência.
- Realtime já está configurado na página; basta adicionar dois `.on("postgres_changes", ...)` para a nova tabela.
