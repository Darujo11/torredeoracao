## Objetivo

Criar uma nova página `/biblia` que permita navegar pelos livros, capítulos e versículos da Bíblia usando a API `https://biblia.autozapx.com/api`, respeitando a versão selecionada (NVI/ACF/ARA) e reutilizando o cache existente.

## UX

Fluxo em três níveis dentro da mesma página, controlado por estado e querystring (`?livro=sl&cap=23`):

1. **Lista de livros** (estado inicial) — Agrupados por testamento (Antigo/Novo) e por `group` (Pentateuco, Históricos, Evangelhos, etc). Cada item mostra nome + abreviação. Busca local por nome.
2. **Grade de capítulos** — Ao clicar num livro: header com nome do livro + botão voltar, grade compacta de números (1..N) baseada em `book.chapters`.
3. **Leitura do capítulo** — Ao clicar num capítulo: lista de versículos numerados, fonte serif (mesmo estilo do `VerseRotator`). Header sticky com: livro · capítulo, seletor de versão (NVI/ACF/ARA — reutiliza `useBibleVersion`), navegação ◀ cap anterior / próximo cap ▶, botão copiar capítulo.

Estado vazio/erro/loading com skeleton sutil. Toast em erro de rede com botão "tentar de novo".

## Arquitetura

**Novos arquivos:**

- `src/lib/bible/api.ts` (estender) — adicionar:
  - `fetchBooks(): Promise<Book[]>`
  - `fetchChapter(version, abbrev, chapter): Promise<{ verses: { number, text }[] }>`
  - Mesmo padrão atual: timeout 4s via `AbortController`, sem auth.
- `src/lib/bible/chapter-cache.ts` — cache de capítulos inteiros em `localStorage`:
  - Chave: `bible:ch:v1:${version}:${abbrev}:${chapter}`
  - TTL 30 dias, single-flight via Map. Mesma estrutura do `verse-cache.ts`.
- `src/lib/bible/books-cache.ts` — cache da lista de livros (TTL 30 dias, chave `bible:books:v1`). Lista raramente muda.
- `src/pages/Biblia.tsx` — página principal com os 3 modos (livros / capítulos / leitura). Usa `useSearchParams` para deep-link.
- (opcional) `src/components/bible/BookList.tsx`, `ChapterGrid.tsx`, `ChapterReader.tsx` — só se a página passar de ~250 linhas; senão tudo em `Biblia.tsx`.

**Editar:**

- `src/App.tsx` — adicionar rota `<Route path="/biblia" element={<Biblia />} />` (pública, sem `ProtectedRoute`).
- `src/components/Header.tsx` — adicionar `{ to: "/biblia", label: "Bíblia" }` em `baseLinks`.
- `src/components/MobileTabBar.tsx` — **não alterar** (a barra tem 5 slots já preenchidos com FAB central). Acesso mobile pelo Header/menu.
- `src/components/VerseRotator.tsx` — adicionar link discreto "Abrir na Bíblia" que navega para `/biblia?livro=${abbrev}&cap=${chapter}#v${number}` baseado no `key` do versículo atual.

## Endpoints usados

- `GET /api/books` → lista (cacheada 30 dias).
- `GET /api/verses/:version/:abbrev/:chapter` → capítulo completo. **Confirmar formato no momento da implementação** (a doc original menciona "Capítulo completo"; se o endpoint real for outro, ajustar para `/verses/:version/:abbrev/:chapter` sem número, que retorna array). Fallback: se vier 404, buscar versículo a versículo em paralelo (limitado).
- Versículo único já implementado continua sendo usado pelo `VerseRotator`.

## Rate limit

Cache 30 dias + cache da lista de livros = praticamente 1 fetch por capítulo por versão por navegador. Bem abaixo dos 20 req/h. Sem token.

## Versão e fallback

- Versão herda de `useBibleVersion` (mesmo seletor do `VerseRotator`).
- Se a API falhar e não houver cache: tela de erro com retry. Sem fallback de capítulo no JSON local (o pool só tem versículos isolados).

## SEO

- `<title>Bíblia Online — Torre de Oração 24h</title>`, meta description dinâmica por capítulo ("Leia Salmos 23 em NVI, ACF e ARA").
- H1 único: "Bíblia" na lista; "Salmos 23" na leitura.
- URL com querystring para deep-link compartilhável.

## Verificação

- `/biblia` lista 66 livros agrupados.
- Clicar em "Salmos" mostra 150 capítulos.
- Clicar em capítulo 23 mostra os 6 versículos com texto.
- Trocar versão no header da leitura: 1ª vez busca, 2ª instantâneo.
- Botões ◀ ▶ navegam capítulos sem recarregar página.
- Link no `VerseRotator` abre direto no capítulo correto e dá scroll no versículo (`#v1`).
- Offline: se nada em cache, mostra erro com retry; se cacheado, mostra normal.
