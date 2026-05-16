## Após login, ir para a Torre

Hoje, ao logar/cadastrar como usuário comum, o app envia para `/dashboard`. O usuário quer que a página principal pós-login seja `/torre` (admin continua indo para `/admin`).

**Mudanças em `src/pages/Login.tsx`:**
- Linha 94: `emailRedirectTo` de `/dashboard` → `/torre`.
- Linha 106: `navigate("/dashboard")` → `navigate("/torre")` (após signup + signin automático).
- Linha 112: `navigate("/dashboard")` → `navigate("/torre")` (após login normal).
- Manter `navigate("/admin")` na linha 62 (fluxo do admin fixo).

O `Dashboard` continua acessível normalmente em `/dashboard` (via menu / tab bar).