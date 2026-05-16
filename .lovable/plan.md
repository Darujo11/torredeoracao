## Página dedicada de Avisos

**1. Nova página `src/pages/Avisos.tsx`**
- Lista todos os avisos ativos (`admin_announcements` onde `active = true`), ordenados do mais recente para o mais antigo.
- Cada item mostra: título (se houver), mensagem completa (preserva quebras de linha), data de publicação e indicação "(editado)" se aplicável.
- Realtime via Supabase channel para refletir novos avisos sem refresh.
- Estado vazio amigável ("Nenhum aviso no momento.").
- Botão "Voltar ao painel" no topo.
- Usa `Header` + estilo glass/serif do resto do app.

**2. Rota em `src/App.tsx`**
- Adicionar `<Route path="/avisos" element={<ProtectedRoute><Avisos /></ProtectedRoute>} />` (seguindo o padrão das outras rotas autenticadas).

**3. Ajustar Dashboard (`src/pages/Dashboard.tsx`)**
- Trocar o `onClick` que rolava até `#aviso-admin` por `navigate("/avisos")`.
- Remover o `<AdminAnnouncementBanner />` e a âncora `#aviso-admin` que adicionei no Dashboard (não são mais necessários — o banner segue só na Torre).

**4. Não mexer em `src/pages/Torre.tsx`** — o `AdminAnnouncementBanner` continua lá.