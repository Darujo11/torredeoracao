## Contexto

O app já está pronto como PWA: tem `public/manifest.webmanifest` com `display: standalone`, ícones, `theme-color`, e o hook `useInstallPrompt` capturando o evento `beforeinstallprompt`. O item "Baixar app" já existe no dropdown do avatar (`InstallAppMenuItem`).

Faltam duas coisas pedidas:
1. Uma mensagem/banner convidando o usuário a instalar.
2. Um botão "Baixar app" logo abaixo do cartão "Meu perfil" na página `/perfil`.

## Solução (somente frontend, sem service worker)

### 1. Banner global de instalação — `src/components/InstallAppBanner.tsx` (novo)

Banner discreto fixado na parte inferior (acima da `MobileTabBar`), aparece quando:
- `canInstall === true` (Android/Chrome/Edge: dispara `prompt()` direto), **ou**
- `isIOS === true` e não está em standalone (abre o mesmo diálogo de passos do `InstallAppMenuItem` — Safari → Compartilhar → Adicionar à Tela de Início).

Esconde quando:
- `isStandalone === true` (já instalado), **ou**
- usuário clicou em "Agora não" (persiste em `localStorage` com chave `pwa-install-dismissed-at` por 7 dias), **ou**
- rota é `/login`.

Visual: card `glass` com ícone `Download`, título "Instale a Torre 24h no seu celular", descrição curta, botão dourado "Instalar" e botão fantasma "Agora não". Em iOS o botão abre o diálogo com os passos do Safari (reaproveitar markup do `InstallAppMenuItem`, extraindo o conteúdo num componente compartilhado `IOSInstallInstructions`).

Montar `<InstallAppBanner />` em `src/App.tsx` ao lado de `<MobileTabBar />`, dentro do `AuthProvider`.

### 2. Botão "Baixar app" na página de perfil

Em `src/pages/Perfil.tsx`, logo abaixo do cartão de avatar/identidade (linha ~209, antes de `<PartnerInviteSection />`), adicionar um novo bloco `glass rounded-2xl p-8 mb-6` com:
- título pequeno "App"
- texto curto "Tenha a Torre 24h sempre à mão — instale como app no seu celular."
- botão dourado "Baixar app" usando o mesmo `useInstallPrompt`.

Comportamento:
- Se `isStandalone` → bloco inteiro escondido (já instalado).
- Se `canInstall` → clique chama `promptInstall()`.
- Se `isIOS` → clique abre o diálogo com os passos do Safari.
- Caso contrário (desktop sem suporte e não-iOS) → mostra texto "Para instalar, abra este site no Chrome/Edge no celular ou no Safari do iPhone." (sem botão).

### 3. Refator pequeno

Extrair o `<Dialog>` de instruções iOS para `src/components/IOSInstallInstructions.tsx` para ser reutilizado por `InstallAppMenuItem`, `InstallAppBanner` e o bloco do Perfil. Sem mudanças de comportamento no menu existente.

## Sem service worker

Não vamos adicionar `vite-plugin-pwa` nem `service-worker.js`. A instalação a partir do manifest já funciona em Chrome/Edge/Android e o "Adicionar à Tela de Início" já funciona no Safari iOS. (Service worker traz risco de cache antigo no preview do Lovable e não é necessário só para tornar o app instalável.)

## Arquivos alterados

- `src/components/IOSInstallInstructions.tsx` — novo (markup compartilhado do diálogo iOS)
- `src/components/InstallAppBanner.tsx` — novo (banner global)
- `src/components/InstallAppMenuItem.tsx` — usar `IOSInstallInstructions`
- `src/pages/Perfil.tsx` — novo bloco "Baixar app" abaixo do cartão de identidade
- `src/App.tsx` — montar `<InstallAppBanner />`
