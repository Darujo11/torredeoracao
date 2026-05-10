## Objetivo

Permitir que o usuário logado favorite versículos e capítulos da Bíblia e veja a lista no perfil, podendo abrir e remover.

## Banco (Supabase — migration)

Tabela `bible_favorites`:

```
id           uuid pk default gen_random_uuid()
user_id      uuid not null references auth.users(id) on delete cascade
kind         text not null check (kind in ('verse','chapter'))
version      text not null check (version in ('nvi','acf','aa'))
abbrev       text not null         -- ex.: 'sl'
book_name    text not null         -- ex.: 'Salmos' (snapshot p/ exibir sem fetch)
chapter      int  not null
number       int                   -- null quando kind='chapter'
text_snippet text                  -- texto salvo (1ª linha p/ versículo, ou null p/ capítulo)
note         text                  -- nota opcional do usuário (futuro; campo já criado)
created_at   timestamptz not null default now()

unique (user_id, kind, version, abbrev, chapter, coalesce(number, 0))
index on (user_id, created_at desc)
```

RLS habilitado. 4 policies (select/insert/update/delete) restritas a `auth.uid() = user_id`.

## Frontend

**Novo hook `src/lib/bible/use-favorites.ts`:**
- `useFavorites()` → `{ favorites, loading, isFavorite(kind, abbrev, chapter, number?), toggle(payload), remove(id), refresh() }`.
- Carrega 1x por sessão; mantém Set em memória para checagens O(1) por chave `${kind}:${version}:${abbrev}:${chapter}:${number ?? '_'}`.
- Se usuário deslogado: `isFavorite` sempre false; `toggle` redireciona para `/login` com toast "Faça login para favoritar".

**`src/pages/Biblia.tsx` (leitura de capítulo):**
- Botão estrela no header sticky para favoritar o **capítulo inteiro**.
- Cada `<li>` de versículo ganha um botão estrela discreto (aparece no hover desktop, sempre visível mobile) para favoritar **aquele versículo**. Salva `text_snippet` com o texto do versículo.
- Estados: vazio → cheio (cor `secondary`/dourado) com toast "Adicionado aos favoritos" / "Removido".

**`src/pages/Perfil.tsx`:**
- Nova seção "Meus favoritos" com 2 abas (Tabs): **Versículos** | **Capítulos**.
- Cada item:
  - Versículo: `Salmos 23:1 · NVI` + snippet itálico truncado em 2 linhas + botões "Abrir" (→ `/biblia?livro=sl&cap=23#v1`) e "Remover".
  - Capítulo: `Salmos 23 · NVI` + botões "Abrir" e "Remover".
- Estado vazio: ícone + texto "Nenhum favorito ainda. Toque na estrela ao ler a Bíblia."
- Ordenação: mais recentes primeiro.

**`src/components/VerseRotator.tsx`:**
- Adicionar pequeno botão estrela ao lado do "Abrir na Bíblia" para favoritar o versículo do slot atual.

## Arquivos

- Migration nova: `bible_favorites` (schema + RLS + índices).
- Novo: `src/lib/bible/use-favorites.ts`.
- Novo: `src/components/bible/FavoriteButton.tsx` (presentational, recebe payload + estado).
- Editar: `src/pages/Biblia.tsx` (header de capítulo + lista de versículos).
- Editar: `src/pages/Perfil.tsx` (seção de favoritos com Tabs).
- Editar: `src/components/VerseRotator.tsx` (botão favoritar).

## Comportamento técnico

- Toggle é otimista: atualiza UI antes da resposta do Supabase; reverte em erro com toast.
- `unique` constraint evita duplicatas; em colisão tratamos como "já existe".
- Sem realtime — basta `refresh()` após toggle local (Set in-memory já cobre).
- Snapshots (`book_name`, `text_snippet`) garantem que a lista do perfil renderize sem nenhum fetch à API da Bíblia.

## Verificação

- Logado, em `/biblia/sl/23`: estrela do capítulo e de cada versículo persistem após reload.
- `/perfil` mostra os itens nas abas corretas; "Abrir" leva ao deep-link com scroll no versículo.
- "Remover" desaparece o item da lista e desfavorita na página da Bíblia.
- Deslogado: clicar na estrela leva ao login.
- RLS: outro usuário não vê favoritos alheios (testar via 2 contas se possível).
