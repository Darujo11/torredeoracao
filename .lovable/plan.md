## Mostrar versão logo abaixo do botão "Baixar app"

**Em `src/pages/Perfil.tsx`:**
- Adicionar `<p className="text-xs text-muted-foreground mt-3">Versão {APP_VERSION}</p>` logo após o `</Button>` do "Baixar app" (linha 264), antes do bloco condicional `{!canInstall && !isIOS && (...)}`.
- Quando o app já estiver instalado (`isStandalone === true`), o card "Baixar app" não aparece. Para esses usuários, mostrar um pequeno bloco glass com "Versão {APP_VERSION}" no mesmo lugar, dentro do `else` lógico (`{isStandalone && <div>Versão {APP_VERSION}</div>}`).
- Remover o `<p>Versão {APP_VERSION}</p>` da linha 378 (rodapé do perfil) para evitar duplicação.

Resultado: versão visível ao abrir o perfil, junto do botão de baixar app.