## Objetivo

Adicionar no **menu do usuário** (dropdown do avatar no Header) um botão **"Baixar app"** que dispara a instalação do PWA. O botão **some automaticamente** quando o app já está instalado (rodando em modo standalone).

O `manifest.webmanifest` e os ícones já existem — falta apenas o gatilho de instalação na UI. Não vamos adicionar service worker (segue a recomendação Lovable: manifest-only é suficiente para "Adicionar à tela inicial" e evita problemas de cache no preview).

## Como funciona em cada plataforma

- **Android / Chrome / Edge / Brave**: usam o evento nativo `beforeinstallprompt`. O botão chama `prompt()` e o navegador mostra o diálogo nativo de instalação. Ao concluir, o evento `appinstalled` dispara e o botão desaparece.
- **iOS / Safari**: não suportam `beforeinstallprompt`. O botão abre um **diálogo com instruções ilustradas**: "Toque em Compartilhar → Adicionar à Tela de Início".
- **Já instalado**: detectamos via `display-mode: standalone` ou `navigator.standalone` e **escondemos o botão** automaticamente.

## Mudanças

### 1) Novo `src/hooks/useInstallPrompt.ts`
Hook que:
- Escuta `beforeinstallprompt` e guarda o evento (chamando `preventDefault()`).
- Escuta `appinstalled` para resetar o estado.
- Detecta iOS (`/iphone|ipad|ipod/i`) e Safari.
- Detecta standalone (`matchMedia('(display-mode: standalone)')` + `navigator.standalone`).
- Expõe: `{ canInstall, isStandalone, isIOS, promptInstall(): Promise<"accepted" | "dismissed" | "unsupported"> }`.

### 2) Novo `src/components/InstallAppMenuItem.tsx`
- Usa o hook acima.
- Se `isStandalone` → retorna `null` (botão some).
- Caso contrário renderiza um `<DropdownMenuItem>` "Baixar app" com ícone `Download`.
  - **Android/desktop com prompt disponível**: clique chama `promptInstall()`. Toast de sucesso/erro.
  - **iOS**: clique abre `<Dialog>` com passo a passo ("Toque em ⎋ Compartilhar → Adicionar à Tela de Início"), ícone visual.
- Persistência leve: se o usuário dispensar, não voltamos a abrir automaticamente; o item permanece no menu até a instalação real (nada de localStorage de "já vi" — usuário pode tentar de novo).

### 3) `src/components/Header.tsx`
- Importar `InstallAppMenuItem`.
- Inserir entre **"Meu perfil"** e **"Sair"** no `DropdownMenuContent`:
```tsx
<DropdownMenuItem onClick={...}>Meu perfil</DropdownMenuItem>
<InstallAppMenuItem />
<DropdownMenuItem onClick={signOut}>Sair</DropdownMenuItem>
```

## O que NÃO vamos fazer

- Não adicionar `vite-plugin-pwa` nem service worker (segue diretriz Lovable; manifest-only basta).
- Não tocar no `index.html` nem no manifest (já estão configurados).
- Não criar página `/install` separada — botão único no menu já atende.

## Resultado esperado

No celular/desktop, o usuário abre o avatar no canto superior, vê **"Baixar app"** com ícone de download. No Android/Chrome aparece o prompt nativo; no iPhone, abre instruções. Após instalar, ao reabrir o app pelo ícone da tela inicial, o botão não aparece mais.
