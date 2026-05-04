# Perfil do usuário + Header com avatar quando logado

## Problema
- O Header mostra "Entrar" mesmo após login
- Não há tela de perfil para editar nome, e-mail, foto ou senha

## O que será feito

### 1. Header (`src/components/Header.tsx`)
- Quando o usuário está logado: substitui o botão "Entrar" por um avatar com menu (dropdown)
- Avatar carrega `avatar_url` e `full_name` da tabela `profiles`
- Menu tem: "Meu perfil" (vai para `/perfil`) e "Sair" (`signOut` + redireciona pra `/`)
- Quando não está logado: mantém o botão "Entrar" atual

### 2. Nova página `/perfil` (`src/pages/Perfil.tsx`) — protegida
Quatro blocos:
- **Foto**: avatar grande + botão de câmera para enviar nova foto (usa Supabase Storage no bucket `avatars`, pasta `{user.id}/`); atualiza `profiles.avatar_url`
- **Dados**: editar nome completo (`profiles.full_name`); WhatsApp aparece somente leitura
- **E-mail**: trocar e-mail via `supabase.auth.updateUser({ email })` — exige confirmação na nova caixa
- **Senha**: nova senha + confirmação via `supabase.auth.updateUser({ password })`

Todas as ações têm validação básica e toasts de sucesso/erro.

### 3. Rota
- Adiciona `/perfil` em `src/App.tsx` dentro de `ProtectedRoute`

## Pré-requisitos no backend
- **Bucket `avatars`** no Supabase Storage (público) com policy permitindo o usuário fazer upload em pasta `{auth.uid()}/`
- **Policy de UPDATE em `profiles`** permitindo `auth.uid() = id`

Se o bucket não existir, o upload falhará com mensagem clara — você precisará criá-lo manualmente no painel do Supabase (ou habilitar o Lovable Cloud para eu criar via migration).

## Resultado
Após login, o header mostra o avatar; clicando no avatar, o usuário vai pra `/perfil` e pode editar nome, foto, e-mail e senha em um único lugar.