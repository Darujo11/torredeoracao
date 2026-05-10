## Plano: Admin total + Mural de avisos global

### 1. Conta admin fixa (`admin` / `Vidanova`)

Como Supabase Auth exige email, vou criar a conta com email sintético `admin@torre.local` e senha `Vidanova`, e expor o login simplificado:

- Em `/login`, adicionar atalho "Entrar como admin" (campo único de senha) que faz `signInWithPassword({ email: "admin@torre.local", password })`.
- Migration: criar o usuário no `auth.users` (via SQL `auth.admin` não é possível por SQL puro) → alternativa: instruir o app a tentar `signUp` na primeira vez que alguém clicar em "Entrar como admin", e logo após inserir a role `admin` em `public.user_roles` para esse `user_id`. Idempotente: se já existir, só faz signIn.
- Após login, garantir via SQL trigger/seed que esse `user_id` tem `role = 'admin'` em `user_roles`.

Aviso de segurança: senha fixa `Vidanova` é fraca e pública neste chat. Recomendo trocar depois pelo painel.

### 2. Mural global de avisos (visível em todas as páginas)

**Banco** (`supabase/_pending_apply/2026_05_10_admin_announcements.sql`):
```
admin_announcements(
  id uuid pk, message text (1..500),
  active boolean default true,
  author_id uuid → auth.users,
  created_at, updated_at
)
```
- RLS: SELECT público para `active = true`; INSERT/UPDATE/DELETE só `has_role(auth.uid(),'admin')`.
- Realtime habilitado.

**UI**:
- `src/components/AdminAnnouncementBanner.tsx`: barra fina no topo (sticky) com a mensagem ativa mais recente, ícone de megafone, botão fechar (dismiss salvo em `localStorage` por id de aviso). Carrega 1 aviso ativo + assina realtime.
- Inserir o componente no `App.tsx` acima das `<Routes>` para aparecer em todas as páginas.
- `src/components/admin/AnnouncementManager.tsx`: lista de avisos com criar/editar/ativar/desativar/apagar. Adicionado como nova seção em `/admin` (`Admin.tsx`).

### 3. Poderes totais do admin (apagar e editar conteúdo de qualquer um)

**Banco** — adicionar políticas RLS de admin nas tabelas de conteúdo:
- `community_posts`, `community_comments`: `UPDATE` e `DELETE` quando `has_role(auth.uid(),'admin')`.
- `prayer_requests`, `prayer_request_comments`, `mural_messages`: idem.
(SELECT já é público nessas tabelas.)

**UI** — usar `useUserRole().isAdmin` para mostrar controles extras:
- `PedidoCard`, cards de `Comunidade`, comentários de pedidos, `PrayingNowMural`: botão "Apagar" (lixeira) e "Editar" (lápis abre dialog com textarea + zod) visíveis quando `isAdmin`.
- Reutilizar handlers existentes (`softDelete` de `community-data.ts`); criar helpers análogos para `prayer_requests` / `prayer_request_comments` / `mural_messages` em `prayer-data.ts`.

### 4. Validação e UX

- Zod em mensagens do mural (1..500) e edições.
- Toasts de sucesso/erro.
- Confirmação (`AlertDialog`) antes de apagar conteúdo de outro usuário.

### Fora de escopo
- Histórico/auditoria de ações do admin.
- Permissões granulares (moderador vs admin).
- Recuperação de conteúdo apagado.

### Resumo de arquivos
- Novo SQL: `admin_announcements.sql` + políticas admin nas tabelas de conteúdo.
- Novos: `AdminAnnouncementBanner.tsx`, `admin/AnnouncementManager.tsx`, dialog de edição genérico.
- Editados: `App.tsx` (banner global), `Login.tsx` (atalho admin), `Admin.tsx` (gerenciador de mural), `PedidoCard.tsx`, `Comunidade.tsx`, `PrayingNowMural.tsx`, `prayer-data.ts`, `community-data.ts`.