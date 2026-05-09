# Plano — Chama viva, grade com memória e atalho de check-in

Três frentes pequenas que reforçam identidade e reduzem fricção do hábito.

---

## 1. Tooltip da chama no header (com próxima meta) + tap no mobile

Hoje o `StreakFlame` mostra apenas `5d` sem contexto. Vamos transformá-lo em um micro-painel:

- **Desktop (hover):** popover (Radix `HoverCard`) com:
  - Título: "Sua chama" + número exato de dias.
  - Status do dia: "Você já orou hoje" ✅ ou "Acenda sua chama hoje".
  - **Próxima meta** com barra de progresso, escolhida dinamicamente entre marcos: 3, 7, 14, 21, 30, 60, 100, 180, 365 dias. Texto: "Faltam X dias para *Atalaia Fiel* (30d)".
  - Link "Ver minha jornada" → `/dashboard#streak`.
- **Mobile (tap):** o `StreakFlame` vira `<button>` que navega para `/dashboard#streak` (mesmo destino do link). Sem popover no toque para evitar conflito com o navegação.
- Reaproveita `streak`, `prayedToday` e marcos já listados em `Dashboard.tsx` (Atalaia Fiel etc.) — extrai a lista de marcos para `src/lib/streak-milestones.ts` para fonte única.
- Em `Dashboard.tsx`, adicionar `id="streak"` na seção de sequência/badges para o scroll-to-anchor.

Sem mudança de schema. Componentes Radix já presentes no shadcn (verificar `src/components/ui/hover-card.tsx`; criar se faltar).

---

## 2. Marcador histórico "você já orou aqui" na grade da Torre

Hoje `prayedSlotIds` (Torre) marca apenas turnos orados **hoje** (zera à meia-noite). Adicionar uma camada de **memória de longo prazo**:

- Nova função `fetchPrayedSlotIdsHistory(userId, days = 90)` em `src/lib/prayer-data.ts` que retorna `Map<slot_id, { count: number, lastAt: string }>` consultando `prayed_slots_public` (mesma view já usada) com `gte("prayed_at", now - 90d)` e `eq("user_id", userId)`.
- Em `Torre.tsx`, novo state `prayedHistory` carregado uma vez por sessão (ou ao logar). Não precisa de realtime — atualiza junto com `fetchPrayedSlotIdsToday()` no INSERT.
- Renderização discreta no `<button>` do slot:
  - Ponto pequeno no canto inferior-esquerdo (`absolute bottom-1 left-1`) com `Sparkle`/`Dot` em `text-flag-green/60`, **só** quando `prayedHistory.has(s.id)` e **não** for `isPrayed` de hoje (para não duplicar com o `Check`).
  - `title` adiciona: "Você já orou neste turno N vez(es) — última em DD/MM".
  - Adicionar entrada na legenda: "● Já orou aqui antes".
- Sem custos de migração; só leitura adicional limitada a 90 dias.

---

## 3. Atalho PWA de check-in (sem service worker)

A app ainda não é PWA. Adicionar **apenas instalabilidade** (manifest-only, sem service worker) — abordagem recomendada quando offline não é necessário, evitando os problemas conhecidos de SW em iframes de preview.

> **Aviso ao usuário:** widgets reais de lockscreen no Android/iOS exigem app nativo (Capacitor + WidgetKit/AppWidget) e não são possíveis com PWA pura. O que oferecemos aqui é o equivalente prático: **ícone instalável na home + atalho rápido de check-in** (long-press no ícone no Android Pixel/Samsung). No iOS o atalho aparece como item da app na busca; o check-in fica a 1 toque após abrir.

Componentes:

- `public/manifest.webmanifest` com:
  - `name`, `short_name: "Torre 24h"`, `theme_color`, `background_color` (puxar do design system).
  - `display: "standalone"`, `start_url: "/torre?src=pwa"`.
  - **`shortcuts`**:
    1. `"Check-in agora"` → `/checkin?src=shortcut` (ícone chama).
    2. `"Ver Torre"` → `/torre`.
    3. `"Pedidos"` → `/pedidos`.
  - Ícones 192/512 + maskable. Geração via `imagegen` reaproveitando a chama dourada do logo, salvos em `public/icons/`.
- `index.html`: `<link rel="manifest" ...>`, `<meta name="theme-color">`, `apple-touch-icon`, `apple-mobile-web-app-capable`.
- **Nova rota `/checkin`** (`src/pages/Checkin.tsx`):
  - Tela full-screen com chama grande pulsando, nome do usuário e botão único "🔥 Acendi minha chama hoje".
  - Se já orou hoje, exibe estado celebrativo "Sua chama já está acesa — Xd" + CTA "Ir para a Torre".
  - Ao confirmar: insere `prayer_logs` (mesma função usada em Torre — extrair `logPrayer()` para `src/lib/prayer-data.ts` se ainda inline), dispara `window.dispatchEvent(new Event("prayer:logged"))`, mostra confirmação e oferece "Fechar" (`window.close()` em standalone) ou "Ir para Torre".
  - Disponível também via deep link normal (não só PWA), permitindo widget de homescreen (atalho criado pelo usuário) apontar para essa URL.
- Rota adicionada em `src/App.tsx` dentro de `<ProtectedRoute>` (redireciona para login com `?next=/checkin` se não autenticado).
- **Sem `vite-plugin-pwa`, sem `sw.js`** — apenas o manifest. Isso evita os problemas de cache no preview e mantém deploy limpo.

---

## Arquivos

**Novos**
- `src/lib/streak-milestones.ts`
- `src/components/StreakHoverCard.tsx` (popover desktop)
- `src/pages/Checkin.tsx`
- `public/manifest.webmanifest`
- `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (gerados)
- (se faltar) `src/components/ui/hover-card.tsx`

**Modificados**
- `src/components/StreakFlame.tsx` — wrapper com `HoverCard` (md+) e `onClick`→navigate (mobile).
- `src/lib/prayer-data.ts` — `fetchPrayedSlotIdsHistory()`, possivelmente `logPrayer()`.
- `src/pages/Torre.tsx` — usa histórico, marca discreta, legenda, carregamento.
- `src/pages/Dashboard.tsx` — `id="streak"` na seção; consumir `streak-milestones.ts`.
- `src/App.tsx` — rota `/checkin`.
- `index.html` — link manifest, meta theme-color, apple touch icons.

Sem migrações de banco. Sem novas dependências (HoverCard já é parte do shadcn padrão).
