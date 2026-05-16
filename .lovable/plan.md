## Editar aviso sem rolar a tela

Causa: ao clicar em "Editar", o `<li>` troca de modo (display → form). Como o form tem `Input` + `Textarea` com `rows={5}`, o card cresce e o conteúdo abaixo é empurrado. O navegador não rola por conta própria, mas o botão "Editar" (que estava na parte inferior do card) desaparece — visualmente parece que "a tela desceu".

**Mudança em `src/components/admin/AnnouncementManager.tsx`:**
- Capturar uma `ref` no `<li>` de cada aviso (via `useRef` map ou inline callback).
- Logo após chamar `setEditingId(a.id)` no clique do botão "Editar", agendar (com `requestAnimationFrame`) `liRef.scrollIntoView({ block: "nearest", behavior: "smooth" })` para manter o card visível e estável na viewport.
- Mesma técnica ao clicar em "Cancelar" (`setEditingId(null)`).

Sem outras alterações — nada de layout fixo nem mudança de schema.