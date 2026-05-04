## Esclarecimento importante sobre a chave anon

Você mencionou que colocou a chave anon nos "secrets do Supabase". Isso **não funciona** para este projeto porque:

- Este é um app **100% frontend** (React + Vite), sem backend/edge functions.
- Secrets do Supabase só são acessíveis por edge functions rodando no servidor do Supabase, não pelo navegador.
- A chave **anon (publishable)** é **pública por design** — ela é projetada para ficar no código frontend, protegida pelas políticas RLS do banco. Não é um segredo.
- Vite também não suporta `NEXT_PUBLIC_*` (isso é Next.js). Em Vite seria `VITE_*`, mas como você não quer arquivo `.env`, a abordagem é hardcoded.

**O que preciso de você:** copie a chave `anon` / `publishable` direto de Supabase → Project Settings → API e cole aqui no chat. Ela começa com `eyJ...` e é segura para versionar.

---

## Plano de integração (após receber a chave)

### 1. Instalar SDK
- `bun add @supabase/supabase-js`

### 2. Criar cliente Supabase
- `src/integrations/supabase/client.ts` exportando `supabase` com:
  - URL: `https://jsecszctqyneehonquia.supabase.co`
  - anon key: (a que você fornecer)
  - `auth: { persistSession: true, autoRefreshToken: true, storage: localStorage }`

### 3. Tipos do banco
- `src/integrations/supabase/types.ts` com types TypeScript de cada tabela (gerados a partir do schema definido abaixo).

### 4. Schema SQL (para você rodar no SQL Editor do Supabase)
Vou entregar um arquivo `supabase-schema.sql` no projeto contendo:

- **Enums:** `app_role` (`admin`, `leader`, `intercessor`), `request_category`.
- **Tabelas:**
  - `profiles` (id → auth.users, nome, telefone, avatar_url, timezone, created_at)
  - `user_roles` (id, user_id, role) — separada por segurança
  - `prayer_slots` (id, slot_index 0–95, start_minutes) — seed dos 96 slots
  - `slot_reservations` (id, slot_id, user_id, weekday nullable, recurring bool, created_at)
  - `prayer_logs` (id, user_id, slot_id, prayed_at) — para streak
  - `prayer_requests` (id, author_id nullable, is_anonymous, title, description, category, is_pinned, created_at)
  - `request_supporters` (request_id, user_id) — quem está intercedendo
- **Função SECURITY DEFINER:** `has_role(_user_id uuid, _role app_role)` para evitar recursão em RLS.
- **Trigger:** `handle_new_user()` que insere em `profiles` e `user_roles` (intercessor) ao criar usuário em `auth.users`.
- **RLS habilitado em todas** as tabelas + policies:
  - profiles: dono lê/edita o seu; todos autenticados leem nome/avatar
  - user_roles: dono lê o seu; só admin altera
  - prayer_slots: leitura pública
  - slot_reservations: leitura pública; usuário cria/deleta as suas
  - prayer_logs: dono insere/lê; leitura agregada pública via view
  - prayer_requests: leitura pública; autor edita/deleta; admin pina
  - request_supporters: leitura pública; usuário insere/remove o seu

### 5. Substituir mocks
- `src/lib/prayer-data.ts`: trocar `generateSlots()` e `PRAYER_REQUESTS` por funções async que consultam Supabase. Manter `VERSES`/`verseOfDay`/`formatSlotTime` locais.
- Páginas afetadas (`Torre`, `Dashboard`, `Pedidos`, `Index`): usar `useEffect` + estado para carregar dados; loaders simples.

### 6. Auth real em `src/pages/Login.tsx`
- `signInWithPassword`, `signUp` (com `emailRedirectTo: window.location.origin`), Google OAuth opcional.
- Listener `onAuthStateChange` configurado **antes** de `getSession()` em um hook `useAuth` (`src/hooks/useAuth.tsx` + Provider em `App.tsx`).
- Proteger rotas `/torre`, `/dashboard`, `/pedidos` redirecionando para `/login` se não autenticado.

### 7. Ações principais ligadas ao banco
- Reservar slot → insert em `slot_reservations`.
- Marcar oração feita → insert em `prayer_logs` (cálculo de streak via query agregada).
- Criar pedido / apoiar pedido → inserts nas respectivas tabelas.

### 8. README
- Atualizar com: passos para rodar o SQL no Supabase, como ativar Email/Google auth, e nota de que a anon key é pública.

---

**Próximo passo:** me envie a chave `anon` (eyJ...) para eu prosseguir com a implementação.