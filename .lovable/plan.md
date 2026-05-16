## Botão "Avisos" no topo do Painel

**Onde:** `src/pages/Admin.tsx`, no cabeçalho do painel (ao lado do botão "Gerenciar admins").

**O que fazer:**
1. Adicionar `id="mural-avisos"` na `<div className="mb-8">` que envolve o `<AnnouncementManager />`.
2. Adicionar um botão `<Button>` com ícone `Megaphone` e label "Avisos" que, ao clicar, faz scroll suave até `#mural-avisos` (`document.getElementById('mural-avisos')?.scrollIntoView({ behavior: 'smooth', block: 'start' })`).
3. Posicionar o botão no header do painel, ao lado de "Gerenciar admins", com o mesmo estilo (`variant="outline" className="glass border-secondary/30"`).

Sem mudanças de lógica/backend — só UI e navegação interna.