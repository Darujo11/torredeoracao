## Objetivo

Permitir que o usuário escolha manualmente qual vídeo aparecerá no hero da Torre 24h (feminino ou masculino), em vez de depender só da heurística pelo nome.

## Mudanças

### 1. Banco — nova coluna em `profiles`

Migração para adicionar:

```sql
alter table public.profiles
  add column if not exists video_preference text
  check (video_preference in ('feminino', 'masculino', 'auto'))
  default 'auto';
```

`auto` = usar a heurística pelo nome (comportamento atual).

### 2. Tela "Meu perfil" (`src/pages/Perfil.tsx`)

Adicionar, dentro do bloco "Dados", um seletor com 3 opções usando `RadioGroup` (shadcn) ou um `Select`:

- Automático (pelo meu nome) — default
- Feminino
- Masculino

Persistir em `profiles.video_preference` ao clicar em "Salvar perfil" (mesma função `saveProfile`, incluindo o novo campo no `update`).

### 3. Torre 24h (`src/pages/Torre.tsx`)

No `useEffect` que hoje calcula o `gender`:
- Buscar também `video_preference` do perfil.
- Se for `feminino` → `setGender("f")`.
- Se for `masculino` → `setGender("m")`.
- Se for `auto` (ou null) → manter `detectGender(name)` como hoje.

### 4. Tipos do Supabase

Após a migração o `types.ts` é regerado automaticamente; nenhum código adicional é necessário além do uso do novo campo.

## Fora do escopo

- Preview do vídeo dentro da página de perfil.
- Outras opções de avatar além de F/M.
- Mudança em outras páginas.
