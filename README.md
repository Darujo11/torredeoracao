# Torre de Oração

Aplicativo PWA de **vigília 24 horas de intercessão**: a comunidade cobre todos os turnos do dia em oração, com painel em tempo real, Bíblia integrada, pedidos, conquistas e ferramentas administrativas.

Construído com **React 18 + Vite + TypeScript + Tailwind + shadcn/ui** e backend em **Supabase** com Auth, Postgres, Realtime, Storage e Edge Functions.

URL pública: https://torredeoracao.lovable.app

---

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Páginas e rotas](#2-páginas-e-rotas)
3. [Funcionalidades](#3-funcionalidades)
4. [Stack técnica](#4-stack-técnica)
5. [Estrutura de pastas](#5-estrutura-de-pastas)
6. [Scripts npm](#6-scripts-npm)
7. [Versão](#7-versão)

---

## 1. Visão geral

A Torre de Oração organiza o dia em **turnos de intercessão** (duração configurável pelo admin, padrão de 15 min) que juntos cobrem as 1440 minutos do dia. Cada usuário pode:

- **Reservar** um ou mais turnos para orar regularmente.
- **Fazer check-in** no momento em que ora, alimentando o painel em tempo real.
- **Ver quem está orando agora** e receber notificações quando irmãos oram.
- **Acompanhar pedidos** da comunidade, apoiar e comentar.
- **Ler a Bíblia** completa, com favoritos, destaques e notas.
- **Ganhar conquistas** e manter sua sequência (streak) de oração.

É um PWA — pode ser instalado na tela inicial em Android, iOS e desktop.

---

## 2. Páginas e rotas

| Rota | Página | Acesso | Descrição |
|------|--------|--------|-----------|
| `/` | — | público | redireciona para `/torre` |
| `/login` | `Login` | público | login/cadastro via Supabase Auth |
| `/torre` | `Torre` | público | grade 24h, hero em vídeo, Alvos de Oração, mural "Orando agora" |
| `/pedidos` | `Pedidos` | público | pedidos de oração da comunidade |
| `/comunidade` | `Comunidade` | público | mural, parcerias, engajamento |
| `/biblia` | `Biblia` | público | Bíblia completa com busca/favoritos/notas |
| `/dashboard` | `Dashboard` | autenticado | painel pessoal do intercessor |
| `/checkin` | `Checkin` | autenticado | registrar oração no turno |
| `/avisos` | `Avisos` | autenticado | comunicados ao corpo |
| `/perfil` | `Perfil` | autenticado | dados do usuário, conquistas, versão |
| `/admin` | `Admin` | admin | mobilização, turnos vagos, duração |
| `/admin/membros` | `AdminMembros` | admin | gestão de membros e papéis |
| `/admin/whatsapp` | `AdminWhatsApp` | admin | integração WhatsApp via Evolution API |
| `/admin/documentos` | `AdminDocumentos` | admin/leader | upload de Alvos de Oração para Google Drive |
| `/admin/geral` | `AdminGeral` | admingeral | webhooks, igrejas, pastores admins, duração de turnos, anúncios |

Rotas protegidas usam `ProtectedRoute`; rotas de admin usam `AdminRoute` (via `useUserRole`).

---

## 3. Funcionalidades

### Torre de Oração (vigília 24h)
- Grade de turnos cobrindo o dia inteiro; duração configurável pelo admin.
- **Reserva** de turnos individuais ou em conjunto ("orar junto neste turno").
- **Destaque do turno atual** com scroll automático até ele ao carregar.
- Marcadores visuais por slot: *Agora*, *Coberto*, *Vago*, *Meu turno*, *Orado hoje*, *Já orei aqui antes* (histórico dos últimos 90 dias).
- **Reset automático à meia-noite** do estado "orado hoje".
- **Slot 23:45 (índice 95)** tem reset especial ao meio-dia — evita que oração da meia-noite deixe o slot verde o dia todo.
- **Convocação para turnos órfãos** (sem intercessor) destacando o mais próximo.
- **Hero em vídeo** adaptado por gênero detectado pelo nome do usuário (`detectGender`).
- Deep-link `?reserve=NN` abre direto o dialog do turno.

### Alvos de Oração
- Admin ou líder faz upload de PDF/DOCX em `/admin/documentos`.
- Arquivo enviado ao **Google Drive** via Edge Function `google-drive-upload` (OAuth2 refresh token).
- Arquivo fica público e o link é salvo em `documents.drive_link`.
- Componente `AlvosOracao` exibe botões por igreja abaixo do hero em `/torre`, ordenados por `churches.sort_order`.
- Atualização em tempo real via Supabase Realtime.

### Tempo real (Supabase Realtime)
- Atualização imediata quando alguém reserva ou ora.
- Toast *"Fulano acabou de orar"* + **flash visual** no slot correspondente.
- Listeners globais montados no `App.tsx`:
  - `MobilizationListener` — alertas de mobilização.
  - `PrayerSupportListener` — alguém apoiou seu pedido.
  - `PartnerNudgeListener` — "cutucada" de parceiro de oração.

### Mural "Orando agora"
- Componente `PrayingNowMural` mostrando, em tempo real, quem está orando neste momento.

### Versículos e devocional
- `VerseRotator` exibe versículos rotativos a partir de um pool pré-gerado (`src/lib/bible/verses-pool.json`).
- `DailyDevotional` traz um devocional diário.

### Bíblia
- Leitura completa por capítulo com **cache local** (`chapter-cache`, `verse-cache`).
- **Busca textual** (`BibleSearchView`).
- **Favoritos** por versículo (`FavoriteButton`, `FavoritesSection`).
- **Destaques coloridos** (`HighlightToolbar`, `HighlightedVerse`).
- **Notas** por versículo (`NotesSection`).
- Seleção de **versão** e **tema de leitura**.

### Pedidos de oração
- Criar, listar, **curtir** e **comentar** pedidos.
- `SupportersSheet` mostra quem está apoiando o pedido.
- Notificação ao autor quando alguém apoia.

### Comunidade e parcerias
- `PartnerCard` e `PartnerInviteSection` para formar parcerias de oração.
- `EngagementPanel` com indicadores de engajamento.
- `PrayerEchoCard` com ecos de oração.

### Conquistas e gamificação
- Sistema de **badges** (`AchievementBadge`, `lib/achievements.ts`).
- **Streak** (sequência de dias orando) com marcos (`streak-milestones.ts`) e `StreakFlame`.
- `PrayerClock` — relógio de oração.

### Anúncios e mobilização
- `AdminAnnouncementBanner` — anúncios gerenciados pelo admin, exibidos abaixo do hero da Torre.
- `MobilizationAlertCard` — alerta de mobilização urgente.
- `BatonBanner` — campanhas tipo "passar o bastão".

### Integração WhatsApp (Evolution API)
- Página `/admin/whatsapp` → `src/pages/AdminWhatsApp.tsx`.
- Edge Function `whatsapp-manager` gerencia envio e filas de mensagens.
- **Lembretes automáticos** via cron Supabase a cada 5 min, enviados 30 min antes do turno.
- Placeholders disponíveis: `{{nome}}`, `{{horario}}`, `{{saudacao}}`, `{{telefone}}`, `{{email}}`.

### Autenticação e papéis
- **Supabase Auth** via `useAuth` / `AuthProvider`.
- **Papéis** (`admin`, `leader`, `intercessor`) em tabela `user_roles` com função `has_role` (security definer).
- `ProtectedRoute` e `AdminRoute` para guardas de rota.
- Login especial para **Admin Geral** (`admingeral@torre.local`) que acessa `/admin/geral`.

### Multi-igreja
- Tabela `churches` com as comunidades participantes (`sort_order` define ordem na exibição).
- Campo `church_id` em `profiles` — membro escolhe sua comunidade no cadastro.
- `user_roles.church_id` vincula líderes (`role = leader`) à sua igreja.
- Líder vê e gerencia apenas documentos da própria igreja; admin global acessa todas.

### Painel Admin Geral (`/admin/geral`)
Consolida todas as ferramentas de administração global:
- **Webhook de reservas** — URL configurável; trigger Postgres `on_slot_reservation_insert` dispara via `pg_net`. Payload: `{ evento, reserva_id, slot_id, horario, nome, telefone, comunidade, timestamp }`. Função `send_all_reservations_to_webhook()` para reenvio em massa.
- **Webhook de avisos** — URL configurável para notificações de novos comunicados.
- **Igrejas** — cadastro e gestão de comunidades parceiras.
- **Pastores admins** — Edge Function `create-pastor-admin` cria usuário Auth e atribui role `leader` com `church_id`.
- **Duração dos turnos** (`SlotDurationManager`).
- **Anúncios** (`AnnouncementManager`) com variantes 1500/2000/3000.

### PWA / Instalação
- `manifest.webmanifest` + ícones.
- `InstallAppBanner`, `InstallAppMenuItem`, `IOSInstallInstructions`, `InstallInstructionsDialog`.
- `useInstallPrompt` para capturar o evento `beforeinstallprompt`.
- `RefreshAppMenuItem` + `lib/refresh-app.ts` para forçar atualização do app.

### Navegação e UI
- `Header` com dropdown de perfil (exibe a **versão do app** acima do botão "Sair").
- `MobileTabBar` — barra de navegação fixa no mobile.
- `Footer` global.
- `AuroraBackground` — fundo animado.
- `ScrollToTop` ao trocar de rota.
- Dois sistemas de toast: shadcn `Toaster` + `sonner` para notificações ricas.

---

## 4. Stack técnica

**Frontend**
- React 18, Vite 5, TypeScript 5
- Tailwind CSS v3 + `@tailwindcss/typography` + `tailwindcss-animate`
- shadcn/ui (Radix UI primitives)
- React Router 6
- TanStack Query (cache de dados)
- React Hook Form + Zod (formulários e validação)
- Framer Motion (animações)
- Lucide React (ícones)
- date-fns, recharts, embla-carousel, cmdk, vaul, sonner

**Backend (Supabase)**
- `@supabase/supabase-js` — Auth, Postgres, Realtime, Storage
- RLS em todas as tabelas; papéis via tabela `user_roles` + função `has_role` security definer
- **Edge Functions:** `google-drive-upload`, `whatsapp-manager`, `create-pastor-admin`
- **Integrações externas:** Google Drive (OAuth2 refresh token), Evolution API (WhatsApp)

**Qualidade**
- ESLint 9, TypeScript strict
- Vitest + Testing Library + jsdom

---

## 5. Estrutura de pastas

```
src/
├── pages/                # rotas (Torre, Pedidos, Biblia, Perfil, Admin, …)
│   ├── Torre.tsx         # grade + hero + AlvosOracao
│   ├── Admin.tsx         # mobilização, turnos vagos
│   ├── AdminGeral.tsx    # painel Admin Geral (webhooks, igrejas, pastores)
│   ├── AdminDocumentos.tsx# upload de Alvos de Oração
│   └── AdminWhatsApp.tsx # integração WhatsApp
├── components/
│   ├── ui/               # primitivos shadcn
│   ├── admin/            # AnnouncementManager, SlotDurationManager
│   ├── bible/            # leitor, busca, favoritos, destaques, notas
│   ├── pedidos/          # PedidoCard, SupportersSheet
│   └── AlvosOracao.tsx   # botões de Alvo por igreja (abaixo do hero)
├── hooks/                # useAuth, useUserRole, useInstallPrompt, use-mobile, use-toast
├── lib/
│   ├── prayer-data.ts    # slots, reservas, logs de oração
│   ├── prayer-settings.ts# duração de turno
│   ├── bible/            # API, cache, favoritos, destaques, versão, tema
│   ├── achievements.ts   # conquistas
│   ├── streak-milestones.ts
│   ├── devotionals.ts
│   ├── gender.ts         # detecção por nome
│   ├── refresh-app.ts
│   └── app-version.ts    # versão exibida no app
├── integrations/supabase/# cliente
└── test/                 # setup vitest
supabase/
└── functions/
    ├── google-drive-upload/index.ts   # upload para Google Drive
    ├── whatsapp-manager/index.ts      # envio WhatsApp via Evolution API
    └── create-pastor-admin/           # criação de pastor admin
public/                   # manifest, ícones, vídeos do hero
scripts/build-verse-pool.ts
```

---

## 6. Scripts npm

```bash
npm run dev          # servidor de desenvolvimento (Vite)
npm run build        # build de produção
npm run build:dev    # build em modo desenvolvimento
npm run preview      # preview do build
npm run lint         # ESLint
npm run test         # vitest (uma rodada)
npm run test:watch   # vitest em modo watch
```

---

## 7. Versão

A versão atual é definida em [`src/lib/app-version.ts`](src/lib/app-version.ts) e é exibida em dois lugares:

- Na página **/perfil**, logo abaixo do e-mail.
- No **dropdown de perfil** do header, logo acima do botão "Sair".

Versão atual: **1.4.2** — toggle de senha no login, fix de igreja no webhook de avisos, botão "Limpar mural".
