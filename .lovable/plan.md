## Objetivo
Quando o usuário já estiver autenticado, não faz sentido mostrar "Junte-se à Torre" (que leva ao /login). Em vez disso, ele deve ir direto para a Torre 24h.

## Mudanças

### 1. `src/pages/Index.tsx`
- Importar `useAuth` de `@/hooks/useAuth`.
- No HERO, condicional baseado em `user`:
  - **Não logado** (atual): botão dourado "Junte-se à Torre" → `/login` + botão outline "Ver a Torre 24h" → `/torre`.
  - **Logado**: substituir por um único botão dourado "Entrar na Torre 24h" → `/torre` (mantendo o botão outline "Meu Painel" → `/dashboard` como secundário).
- Mesma lógica no CTA final ("A Torre aguarda você"): se logado, trocar "Quero ser intercessor" → `/login` por "Reservar meu turno" → `/torre`.

### 2. `src/App.tsx` (abrir Torre como início quando logado)
- Na rota `/`, renderizar um wrapper que:
  - Se `useAuth().loading` → não redireciona (evita flicker).
  - Se `user` existe → `<Navigate to="/torre" replace />`.
  - Caso contrário → `<Index />` (landing pública atual).
- Isto garante que, após login, a home leva direto aos slots da Torre.

## Fora de escopo
- Não mexer no Header (já oculta "Entrar" quando logado e mostra avatar).
- Não alterar conteúdo da página `/torre`.
