## Objetivo

Quando o usuário logado é admin (mobile), reorganizar os acessos:

1. Na **tab bar inferior** (`MobileTabBar`), o botão "Painel" passa a ser **"Admin"** (rota `/admin`, ícone `Shield`).
2. O acesso ao **"Painel de Vigília"** (rota `/dashboard`) some da tab bar e passa a viver dentro do **Perfil**, como um botão destacado **logo abaixo do card "Meu perfil"** (acima do bloco "Baixar app").

Usuários não-admin continuam vendo o "Painel" na tab bar como hoje — nada muda para eles.

## Mudanças

### `src/components/MobileTabBar.tsx`
- Importar `useUserRole` e o ícone `Shield`.
- `rightTabs` passa a ser calculado: se `isAdmin`, segunda aba vira `{ to: "/admin", label: "Admin", icon: Shield }`; senão mantém `{ to: "/dashboard", label: "Painel", icon: LayoutDashboard }`.

### `src/pages/Perfil.tsx`
- Logo após o card "Meu perfil" (antes do bloco "Baixar app"), renderizar **apenas para admins** um novo card glass com:
  - Título "Painel de Vigília" + descrição curta ("Sua agenda, sequência e conquistas").
  - Botão dourado (`bg-gradient-gold`) "Abrir painel" navegando para `/dashboard`, ícone `LayoutDashboard`.
- Usar `useUserRole()` para condicionar a renderização.

## Fora do escopo
- Header desktop continua igual (já tem os dois links visíveis).
- Sem mudanças em rotas, permissões ou dados.
