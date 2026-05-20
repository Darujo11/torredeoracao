# Atualizar README.md com a documentação completa do app

## Objetivo
Substituir o `README.md` atual (que só tem um TODO) por uma documentação completa, em português, explicando todas as funcionalidades da **Torre de Oração**.

## Estrutura proposta do README

### 1. Visão geral
- O que é a Torre de Oração: PWA de vigília 24h de intercessão.
- Conceito de "turnos" cobrindo as 24 horas do dia.
- Construído com React + Vite + Tailwind + shadcn/ui + Supabase (Lovable Cloud).

### 2. Páginas e rotas
- `/torre` — grade 24h de turnos, hero em vídeo, mural "Orando agora", versículos rotativos, alerta de mobilização, anúncios admin.
- `/pedidos` — pedidos de oração da comunidade (curtir, comentar, apoiar).
- `/comunidade` — mural da comunidade, parcerias de oração, painel de engajamento.
- `/biblia` — Bíblia completa com busca, favoritos, marcadores/destaques e notas.
- `/dashboard` — painel pessoal do intercessor (protegido).
- `/checkin` — check-in de oração no turno (protegido).
- `/avisos` — avisos e comunicados (protegido).
- `/perfil` — perfil do usuário, conquistas, versão do app (protegido).
- `/admin` e `/admin/membros` — painel administrativo (anúncios, duração de turnos, membros).
- `/login` — autenticação.

### 3. Funcionalidades principais

**Torre de Oração (vigília 24h)**
- Grade de turnos (duração configurável pelo admin) cobrindo 1440 min do dia.
- Reserva de turno, visualização de intercessores por horário.
- Destaque do turno atual, scroll automático até ele.
- Marcadores visuais: agora, coberto, vago, "meu turno", "orado hoje", "já orei aqui antes".
- Reset automático à meia-noite do estado "orado hoje".
- Convocação para turnos órfãos (sem intercessor).
- Hero em vídeo adaptado por gênero detectado pelo nome.

**Tempo real (Supabase Realtime)**
- Atualização imediata quando alguém reserva ou ora.
- Toast "Fulano acabou de orar" + flash visual no slot.
- Listeners globais: mobilização, apoio à oração, "cutucada" de parceiro.

**Mural "Orando agora"**
- Mostra em tempo real quem está orando neste momento.

**Versículos**
- Rotator de versículos a partir de pool pré-gerado (`verses-pool.json`).
- Devocional diário.

**Bíblia**
- Leitura completa por capítulo, com cache local.
- Busca textual.
- Favoritos, destaques coloridos e notas por versículo.
- Seleção de versão e tema de leitura.

**Pedidos de oração**
- Criar, listar, curtir e comentar pedidos.
- Folha lateral mostrando quem está apoiando o pedido.

**Comunidade e parcerias**
- Cards de parceiros de oração.
- Convite para novos parceiros.
- Painel de engajamento e ecos de oração.

**Conquistas e gamificação**
- Badges de conquistas (`achievements.ts`).
- Marcos de sequência (streak) e chama de streak.
- Relógio de oração.

**Anúncios administrativos**
- Banner de anúncios gerenciado pelo admin.
- Card de alerta de mobilização.
- Baton banner para campanhas.

**Autenticação e papéis**
- Login via Supabase Auth.
- Rotas protegidas (`ProtectedRoute`) e rotas de admin (`AdminRoute`) com hook `useUserRole`.
- Detecção de gênero pelo nome para personalizar conteúdo.

**Admin**
- Gerenciador de anúncios (com variações de tamanho).
- Configuração da duração de cada turno.
- Gestão de membros.

**PWA / Instalação**
- Banner e item de menu para instalar o app.
- Instruções específicas para iOS.
- Manifest, atualização do app (`refresh-app.ts`), item de menu para refresh.

**Navegação e UI**
- Header com dropdown de perfil (exibe versão do app acima do "Sair").
- Tab bar mobile fixa.
- Footer.
- Fundo aurora animado.
- Scroll-to-top em troca de rota.
- Toaster duplo (shadcn + sonner) para notificações.

### 4. Stack técnica
- React 18, Vite 5, TypeScript 5, Tailwind v3, shadcn/ui (Radix).
- React Router 6, TanStack Query, React Hook Form + Zod.
- Framer Motion para animações.
- Supabase JS (auth, postgres, realtime, RLS) via Lovable Cloud.
- Lucide icons, date-fns, recharts, embla-carousel.

### 5. Estrutura de pastas (resumo)
- `src/pages` — páginas das rotas.
- `src/components` — componentes (incluindo `ui/` do shadcn, `admin/`, `bible/`, `pedidos/`).
- `src/hooks` — `useAuth`, `useUserRole`, `useInstallPrompt`, etc.
- `src/lib` — domínio: `prayer-data`, `prayer-settings`, `bible/`, `achievements`, `gender`, `app-version`, etc.
- `src/integrations/supabase` — cliente Supabase.
- `supabase/` — schema e migrations pendentes.

### 6. Scripts npm
- `dev`, `build`, `build:dev`, `preview`, `lint`, `test`, `test:watch`.

### 7. Versão atual
- Referência a `src/lib/app-version.ts` (hoje `1.4.0`), exibida no perfil e no popup do header.

## Arquivos alterados
- `README.md` (sobrescrito).
