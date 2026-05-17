## Objetivo

No menu do avatar (canto superior direito), o item **"Baixar app"** — logo abaixo de "Atualizar app" — precisa:

1. Disparar a instalação PWA real quando o navegador suportar.
2. Aparecer **sempre**, inclusive para o admin e mesmo quando o app já está instalado (hoje ele some nesses casos).

## Mudanças

### `src/components/InstallAppMenuItem.tsx`
- Remover o `if (isStandalone) return null;` — o item passa a aparecer sempre (admin incluso, já que o menu é o mesmo para todos).
- Comportamento ao clicar:
  - Se `canInstall` (evento `beforeinstallprompt` capturado) → chama `promptInstall()` (instala via PWA nativo) e mostra toast de sucesso/cancelado.
  - Se `isStandalone` → toast informando "App já instalado".
  - Se iOS → toast com instrução "Compartilhar → Adicionar à Tela de Início".
  - Caso contrário (desktop/navegador sem suporte) → toast "Abra no Chrome/Edge (Android) ou Safari (iPhone) para instalar".
- O texto do item continua "Baixar app" com ícone `Download`.

### Nada mais muda
- `Header.tsx` já renderiza `<InstallAppMenuItem />` logo após `<RefreshAppMenuItem />` para todos os usuários autenticados — admin incluso.
- A página `/perfil` e seu card "Baixar app" ficam como estão.
- Manifest PWA (`public/manifest.webmanifest`) já está configurado — sem necessidade de adicionar service worker.

## Detalhe técnico

O hook `useInstallPrompt` já captura `beforeinstallprompt` e expõe `canInstall`, `isStandalone`, `isIOS`, `promptInstall()`. A instalação PWA real depende do navegador disparar esse evento — funciona em Chrome/Edge Android e desktop; iOS exige o fluxo manual de "Adicionar à Tela de Início" (instrução via toast).