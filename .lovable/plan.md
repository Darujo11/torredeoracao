## Pedidos como feed estilo Instagram

Redesenhar a página `/pedidos` como um feed social: card com avatar/nome/tempo, texto, ações (orar/comentar/compartilhar), contadores e thread de comentários inline com input para adicionar — tudo com realtime.

### UX

**Layout**
- Coluna única, `max-w-2xl`, espaçamento generoso entre cards.
- Header da página: título compacto + chips de categoria + botão "+ Novo pedido" (no desktop) ou FAB flutuante no canto inferior direito (no mobile).

**Card de pedido**
1. **Header**: `Avatar` (fallback iniciais) · `Nome` (negrito) · `· tempo relativo` · chip da categoria à direita · pin se fixado.
2. **Corpo**: título serif + descrição. Descrição com `line-clamp-3` + "ver mais" para abrir tudo.
3. **Barra de ações** (estilo Instagram): três ícones grandes lado a lado:
   - 🙏 **Orei por você** (`Hand` ou emoji) — toggle, dourado quando ativo, anima ao tocar (já existe `animate-scale-in`).
   - 💬 **Comentar** — abre/foca o input de comentário.
   - 📤 **Compartilhar** — `navigator.share` ou copiar link `/pedidos#<id>`.
4. **Resumo de orações**: `"Maria, João e mais 12 oraram por este pedido"`. Click abre lista completa em `Sheet` (drawer).
5. **Comentários**:
   - Mostra os **2 mais recentes** (avatar pequeno · nome · texto · tempo).
   - "Ver todos os 8 comentários" abre a thread completa inline (não modal).
   - Input ancorado na base do card: avatar do usuário + `Input` "Adicionar comentário…" + botão `Enviar` (envia em Enter; Shift+Enter quebra linha).
   - Comentário próprio: ícone de lixeira para apagar (RLS: só o autor).
6. **Realtime**: assinar `INSERT` em `prayer_request_comments` e `request_supporters` para atualizar contadores e listas sem reload.

**Filtros**: chips no topo continuam (Todos/Saúde/...), mas em estilo mais limpo (pílulas com dourado quando ativo).

### Banco

Nova tabela `prayer_request_comments`:

```sql
create table public.prayer_request_comments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.prayer_request_comments (request_id, created_at desc);
alter table public.prayer_request_comments enable row level security;
create policy "read all" on public.prayer_request_comments for select using (true);
create policy "insert own" on public.prayer_request_comments for insert with check (auth.uid() = user_id);
create policy "delete own" on public.prayer_request_comments for delete using (auth.uid() = user_id);
```

Habilitar realtime: `alter publication supabase_realtime add table public.prayer_request_comments;`.

### Camada de dados (`src/lib/prayer-data.ts`)

Adicionar:
- Tipo `PrayerComment { id, requestId, userId, name, avatar_url, text, createdAt }`.
- `fetchCommentsForRequests(requestIds)`: traz **todos** os comentários dos pedidos da página de uma vez (1 query) + nomes/avatares via `profiles`.
- Estender `PrayerRequest` com `authorAvatar?: string | null`, `comments: PrayerComment[]`, `commentsCount: number`.
- Em `fetchPrayerRequests`, buscar `profiles.avatar_url` (já lê `phone`/`full_name`) e fazer um count de comentários por pedido.
- `addComment(requestId, userId, text)`, `deleteComment(id)`.
- (Opcional) `unsupportRequest(requestId, userId)` para permitir desfazer "Orei" — *fora deste escopo, manter só toggle one-way como hoje*.

### Componentes

- **`src/components/pedidos/PedidoCard.tsx`** (novo) — card completo (header, corpo, ações, resumo, comentários inline, input).
- **`src/components/pedidos/CommentList.tsx`** + **`CommentItem.tsx`** + **`CommentComposer.tsx`** — pequenos, focados.
- **`src/components/pedidos/SupportersSheet.tsx`** — drawer com a lista completa de quem orou.

### `src/pages/Pedidos.tsx`

- Refatorar para usar `<PedidoCard>` por item.
- Subscrição realtime única no nível da página: `prayer_request_comments` + `request_supporters` → atualiza estado sem `load()` brusco.
- `+ Novo pedido` permanece em `Dialog`; visualmente como FAB no mobile (`fixed bottom-24 right-5`) e botão no header no desktop.

### Validação

- Curtir (orar) atualiza visual e contador imediatamente; estado persiste após refresh.
- Comentar com Enter publica; aparece no card próprio e em outros usuários em tempo real.
- "Ver todos os comentários" expande a lista; lixeira aparece só nos próprios comentários e remove instantaneamente.
- Compartilhar copia/abre share nativo; lista completa de quem orou abre no Sheet.
- Mobile: FAB flutuante visível acima da `MobileTabBar`; cards legíveis e ações tocáveis (>=44px).
