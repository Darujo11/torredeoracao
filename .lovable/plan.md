## Diagnóstico

O código foi feito, mas você não vê nada porque o navegador está suprimindo o evento `beforeinstallprompt` no contexto atual:

- O preview do Lovable roda dentro de um **iframe** — Chrome/Edge não disparam `beforeinstallprompt` em iframes.
- Você está no **desktop** (viewport 1128×886), não em iOS.
- Resultado: `canInstall = false` e `isIOS = false` → tanto o `InstallAppBanner` quanto o bloco "Baixar app" do Perfil se escondem (essa é a lógica atual).

Ou seja: o botão **vai aparecer** quando o app for aberto pela URL publicada (`https://torredeoracao.lovable.app`) no Chrome/Edge do celular ou no Safari do iPhone — mas não dentro do editor do Lovable nem no desktop sem suporte.

## O que vou ajustar

Quero que **sempre** apareça algo sobre instalação, mesmo quando o navegador não oferece o prompt nativo, para o usuário ver e ter instruções.

### 1. Bloco "Baixar app" no Perfil — sempre visível (se não estiver instalado)

Em `src/pages/Perfil.tsx`, mudar a lógica para mostrar o bloco em três estados:

- **Pode instalar agora** (`canInstall`): botão dourado "Baixar app" → dispara prompt nativo.
- **iOS sem standalone**: botão "Como instalar no iPhone" → abre diálogo com passos do Safari.
- **Outros casos** (desktop / preview / navegador sem suporte): mostra o bloco com texto "Abra este site no Chrome/Edge no Android ou no Safari do iPhone para instalar como app" e um botão **secundário "Ver instruções"** que abre um diálogo curto com:
  - Android/Chrome: menu ⋮ → "Instalar app" / "Adicionar à tela inicial"
  - iPhone/Safari: Compartilhar → "Adicionar à Tela de Início"

Esconder o bloco somente quando `isStandalone === true` (já instalado).

### 2. Banner global — também aparecer com instruções

Em `src/components/InstallAppBanner.tsx`, hoje ele só monta se `canInstall || isIOS`. Vou mudar para também aparecer no estado "navegador sem suporte" exibindo um CTA "Como instalar" que abre o mesmo diálogo de instruções genéricas.

Continua respeitando:
- Esconde se `isStandalone`
- Esconde por 7 dias após "Agora não"
- Esconde em `/login`

### 3. Componente novo: `InstallInstructionsDialog`

`src/components/InstallInstructionsDialog.tsx` — diálogo único com **duas abas/seções** (Android e iPhone), reutilizado pelo banner e pelo bloco do Perfil. Substitui (e generaliza) o atual `IOSInstallInstructions` em chamadas que precisam cobrir ambas as plataformas; o componente iOS-only continua para o item do menu.

## Onde testar

Para ver o prompt nativo de verdade:
1. Abra `https://torredeoracao.lovable.app` no Chrome/Edge do **celular Android** (fora do iframe do editor).
2. Ou no Safari do **iPhone** (vai aparecer o botão "Como instalar no iPhone").

Dentro do editor do Lovable, agora você verá o bloco com texto explicativo + botão "Ver instruções" — confirmando que está tudo no lugar.

## Arquivos alterados

- `src/components/InstallInstructionsDialog.tsx` — novo (instruções Android + iPhone)
- `src/components/InstallAppBanner.tsx` — mostrar também no estado "sem suporte" com CTA "Como instalar"
- `src/pages/Perfil.tsx` — bloco "Baixar app" sempre visível (exceto se já instalado), com 3 estados
