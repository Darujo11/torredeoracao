# Mural da Comunidade

Nova área `/comunidade` no app: um feed onde intercessores publicam posts (testemunhos, reflexões, avisos), e os outros podem curtir, comentar e denunciar. Visitantes leem; só logados interagem.

## Experiência

- Nova aba **Comunidade** no header (entre Pedidos e Perfil).
- Topo: caixa "Compartilhe com a comunidade…" (só aparece logado), com seletor de **categoria** e botão Publicar.
- Categorias fixas: **Testemunho**, **Reflexão**, **Aviso**, **Versículo**, **Gratidão**, **Outro** (com cores/badges).
- Filtro por categoria (chips) + ordenação "Mais recentes" / "Mais curtidos".
- Cada card de post mostra: autor (nome do perfil ou "Anônimo" opcional), categoria, tempo, texto, contagem de curtidas e comentários.
- Ações no card: ❤️ curtir (toggle, otimista), 💬 abrir comentários, ⋯ menu (Apagar se for autor/admin, Denunciar se for de outro).
- Comentários inline expansíveis: lista + caixa para escrever (também com curtir e apagar do próprio).
- Realtime: novos posts/comentários/curtidas aparecem sem precisar recarregar.
- Painel admin (`/admin`): nova aba **Denúncias** com lista de itens reportados, motivo, link para o post/comentário e botões "Apagar conteúdo" / "Ignorar".

## Detalhes técnicos

### Banco (Lovable Cloud / Supabase)

Novas tabelas com RLS:

- `community_posts` — `id, author_id, is_anonymous, category, content (text, max 2000), created_at, deleted_at`.
- `community_comments` — `id, post_id, author_id, content (text, max 1000), created_at, deleted_at`.
- `community_likes` — `id, user_id, target_type ('post'|'comment'), target_id, created_at`. Unique (`user_id, target_type, target_id`).
- `community_reports` — `id, reporter_id, target_type, target_id, reason, status ('open'|'resolved'|'ignored'), created_at, resolved_by, resolved_at`.

RLS:
- SELECT público em posts/comments/likes (apenas onde `deleted_at is null`).
- INSERT: exige `auth.uid() = author_id` (e usuário autenticado).
- DELETE/soft-delete: autor OR `has_role(auth.uid(),'admin')` — feito via UPDATE setando `deleted_at`.
- `community_reports`: INSERT autenticado; SELECT/UPDATE só admin (via `has_role`).

Realtime habilitado nas 3 tabelas de conteúdo via `supabase_realtime` publication.

### Frontend

- `src/lib/community-data.ts` — fetch/insert/like/report, com mapeamento de nomes igual ao usado em `prayer-data.ts` (helper `looksLikePhone` reutilizado).
- `src/pages/Comunidade.tsx` — feed, composer, filtros, realtime subscriptions.
- `src/components/community/PostCard.tsx`, `CommentList.tsx`, `Composer.tsx`, `ReportDialog.tsx`.
- `src/pages/Admin.tsx` — adicionar Tab "Denúncias" reutilizando layout existente.
- Rota nova em `src/App.tsx` (`/comunidade`, pública; ações protegidas pelo `useAuth`).
- Item de menu no `Header.tsx`.

### Validação e segurança

- Zod nos formulários: `content` 1–2000 (post) / 1–1000 (comentário); categoria do enum; motivo de denúncia 1–300.
- Curtir é idempotente (unique constraint + upsert / delete).
- Soft delete preserva histórico para moderação.

## Fora de escopo (podemos fazer depois)

- Anexar imagens aos posts.
- Notificações push quando alguém comenta/curte seu post.
- Menções (@usuario) e respostas aninhadas.
- Bloqueio de usuários.
