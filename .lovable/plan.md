# Botão "Baixar app" sem diálogo de instruções

## Comportamento

- Quando o navegador suporta instalação direta (Android/Chrome/Edge): clique → prompt nativo (já funciona).
- Quando **não** suporta (iPhone/Safari etc.): mostrar um toast curto explicando o caminho manual no menu do navegador. **Sem diálogo.**
- Em ambos os casos, no sucesso continua mostrando o toast "App instalado!".

## Mudanças

1. **`src/components/InstallAppMenuItem.tsx`**
   - Remover `useState` de `showHelp` e o `<InstallInstructionsDialog>`.
   - No `handleClick`: se `canInstall`, chama `promptInstall()`; senão, dispara um `toast` com mensagem amigável (texto adaptado para iOS vs. outros).

2. **`src/components/InstallAppBanner.tsx`**
   - Mesma simplificação: remover `showHelp`/dialog; trocar texto do botão para sempre "Instalar"; no clique sem suporte, mostrar o mesmo toast.

3. **`src/components/InstallInstructionsDialog.tsx`**
   - Deixar o arquivo intocado por enquanto (não é mais referenciado, mas posso removê-lo também — pergunto na execução se aparecer dúvida; por padrão mantenho para evitar quebrar imports residuais).

## Texto do toast (proposta)

- iPhone/Safari: "Abra o menu Compartilhar e toque em \"Adicionar à Tela de Início\"."
- Outros: "Abra o menu do navegador e toque em \"Instalar app\"."
