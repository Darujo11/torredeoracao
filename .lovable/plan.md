## Mostrar versão sempre visível no Perfil

Hoje a "Versão {APP_VERSION}" só aparece dentro do card "Baixar app" (quando `!isStandalone`) ou em um card separado quando `isStandalone`. Em alguns dispositivos a detecção falha ou o card fica abaixo da dobra e o usuário não vê.

**Em `src/pages/Perfil.tsx`:**
- Adicionar um badge sempre visível logo abaixo do nome/email do usuário no header (depois da linha 223 — `{uploading && ...}`):
  ```tsx
  <p className="text-[11px] text-muted-foreground mt-1">
    Versão {APP_VERSION}
  </p>
  ```
- Remover o card `{isStandalone && (...)}` que adicionei antes (não precisa mais — versão fica garantida no header).
- Manter a linha "Versão {APP_VERSION}" abaixo do botão "Baixar app" (informativa para quem está vendo o card de instalação).

Resultado: ao abrir o perfil, a versão aparece imediatamente no topo, junto dos dados do usuário.