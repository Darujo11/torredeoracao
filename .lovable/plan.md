## Otimização para celular

Foco: viewport ~375–414px. Sem mudar regras de negócio — só apresentação e navegação.

### 1. Header (mobile)
- Logo encurtada no mobile: só "Torre 24h" + chama (esconder "de Oração" abaixo de `sm`).
- Padding container reduzido (`px-3` no mobile, `px-6` ≥md).
- Avatar: trigger com área de toque 44×44px.
- Sem menu hambúrguer — navegação principal vai para uma **bottom nav fixa** (próximo item).

### 2. Bottom Navigation (novo componente — só mobile)
- `src/components/MobileTabBar.tsx`: barra fixa no rodapé, visível só `<md`, com 4 ícones+rótulos (Torre, Pedidos, Comunidade, Painel).
- Item ativo destacado em `text-secondary` com ponto dourado.
- Adiciona `pb-20 md:pb-0` no `<body>` ou em wrappers das páginas para evitar sobreposição.
- Render em `App.tsx` ao lado das rotas (oculto em /login).

### 3. Torre (`src/pages/Torre.tsx`)
- Hero: reduzir altura no mobile (`h-[42vh] min-h-[300px]`), título `text-4xl`.
- Grade de slots: hoje `grid-cols-4` no mobile; manter, mas:
  - `gap-1.5` em vez de `gap-2`.
  - `p-1.5` nos botões + `min-h-[56px]` (toque confortável).
  - Tipografia: hora `text-xs`, nome `text-[10px]`.
  - Truncar nome com `max-w-full`.
- Legenda: `text-[10px]` e `gap-2` no mobile, sem quebrar em 2 linhas.
- Diálogo: `max-w-[95vw]` + padding interno reduzido.
- Cards "Estado da Torre" / "Legenda": empilhar (já é `md:grid-cols-2`, ok).

### 4. Dashboard (`src/pages/Dashboard.tsx`)
- Container: `py-6 md:py-12`, `px-4`.
- Título h1: `text-3xl md:text-5xl`.
- Card "Próximo turno":
  - Padding `p-5 md:p-8`.
  - Hora: `text-4xl md:text-5xl`.
  - Botão "Marcar como Orado" full-width no mobile (`w-full md:w-auto`), altura `h-14` (toque grande).
  - Botão "Desfazer" reposicionado abaixo do CTA no mobile (não absolute).
- Stats: já `sm:grid-cols-3`, mas no mobile mostrar em `grid-cols-3` compacto (3 cards lado a lado em mini) — reduzir padding para `p-4` e ícone+valor menor.
- "Meus turnos": cards com `grid-cols-2` no mobile (em vez de 1 coluna).
- Círculo de Oração: garantir que o SVG escala (`max-w-full h-auto`).

### 5. Index / Landing (`src/pages/Index.tsx`)
- Hero: `py-12 md:py-28`, h1 `text-4xl md:text-7xl`, verso `text-base md:text-2xl`.
- CTAs: já `flex-col sm:flex-row`, mas garantir botões `w-full sm:w-auto`.
- Seção clock+stats: no mobile, clock primeiro com `max-w-[280px] mx-auto`; stats em `grid-cols-3` compacto.
- Features: `grid-cols-1` no mobile (já é), reduzir padding card para `p-6`.
- CTA final: padding `p-6 md:p-12`.

### 6. Tipografia / tokens globais
- Adicionar utilitário em `src/index.css`: `html { -webkit-tap-highlight-color: transparent; }` e safe-area:
  ```css
  @supports (padding: max(0px)) {
    .safe-bottom { padding-bottom: max(env(safe-area-inset-bottom), 0.5rem); }
  }
  ```
- Aplicar `safe-bottom` na MobileTabBar.

### 7. Viewport meta
- Conferir `index.html` tem `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` (adicionar `viewport-fit=cover` se faltar).

### Arquivos afetados
- novo: `src/components/MobileTabBar.tsx`
- editados: `src/components/Header.tsx`, `src/pages/Torre.tsx`, `src/pages/Dashboard.tsx`, `src/pages/Index.tsx`, `src/index.css`, `src/App.tsx`, `index.html`

### Fora do escopo
- PWA / app nativo (Capacitor).
- Mudanças em Pedidos, Comunidade, Perfil, Admin (posso fazer numa segunda etapa se quiser).
- Lazy-load do vídeo hero / troca de animações (performance pesada — segunda etapa).