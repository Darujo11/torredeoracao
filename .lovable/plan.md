## Buscar trechos na Bíblia

Hoje o campo de busca da Bíblia procura **só nomes de livros**. Vamos adicionar busca **dentro do texto** dos versículos, em qualquer livro/capítulo, com snippet e link direto.

### Limitação técnica e solução

A API atual (`biblia.autozapx.com`) não tem endpoint de busca e tem limite de 20 req/h. Não dá para varrer ~1.189 capítulos online.

**Solução**: carregar **sob demanda** o JSON completo da versão escolhida do projeto open-source `thiagobodruk/bible` (Creative Commons BY-NC, mesmas versões: NVI, ACF, AA — ~1.2 MB cada) via CDN jsDelivr, e indexar em memória.

- URL: `https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/pt_<version>.json`
- Carregamento assíncrono na primeira busca daquela versão; cache em memória + persistência via `Cache Storage API` (chave `bible-fts-<version>-v1`) para próximas sessões.
- Estrutura: `[{ abbrev, book, chapters: [["v1", "v2", ...], ...] }]`.

### UX

**Onde aparece**:
- Na tela inicial da Bíblia (`/biblia` sem livro selecionado), abaixo do campo de busca atual, um botão pequeno: **"🔎 Buscar nos textos da Bíblia"**. Quando o usuário digita algo, esse botão também aparece como sugestão: *"Buscar '<termo>' em todo o texto"*.
- Quando ativado, abre uma nova view `BibleSearchView` (sem mudar de rota — controlada por param `?q=...&v=nvi`).

**A view `BibleSearchView`**:
- Cabeçalho com botão Voltar, campo de busca (focado), seletor de versão (NVI/ACF/ARA), opção *"palavra inteira"*.
- Estado: carregando dataset (com barra de progresso "Preparando NVI… 1.2 MB"), digitando, resultados.
- Resultados agrupados pelo livro: `Gênesis (3)`, `Salmos (12)`, etc., colapsáveis.
- Cada item: `Gn 1:3 — "E disse Deus: Haja **luz**; e houve luz."` — termo em negrito (`<mark>`), 2 linhas máximas, click navega para `/biblia?livro=gn&cap=1#v3`.
- Limite inicial: 200 resultados; botão "Carregar mais".
- Vazio: "Nenhum versículo contém '<termo>'."
- Atalho `Esc` limpa busca; `Enter` força refetch.

### Implementação

**Novo `src/lib/bible/full-text.ts`**
- `async function loadFullBible(version: BibleVersion): Promise<FullBible>` — fetch do CDN com `Cache Storage API`, retorna estrutura normalizada com abbrev em minúsculo (mapear caso necessário pelos books já carregados).
- `function searchVerses(bible, query, opts): SearchResult[]` — normalização Unicode (NFD + remover diacríticos), regex `\b<termo>\b` se "palavra inteira", senão `includes`, com snippet contendo o texto bruto + offset do match.
- Limite `maxResults` configurável (default 500), `signal` (`AbortController`) para permitir cancelar buscas longas.

**Novo `src/components/bible/BibleSearchView.tsx`**
- Recebe `version`, `setVersion`, `onClose`, `initialQuery`.
- Usa hook `useEffect` para carregar o JSON da versão atual; mostra Skeleton com tamanho ~1.2 MB e progresso pelo `Content-Length` do fetch (ou estado `idle/loading/ready/error`).
- Faz busca debounced (250 ms) usando `useDeferredValue`.
- Renderiza resultados com `<mark>` no termo.

**Edição em `src/pages/Biblia.tsx`**
- Adicionar estado `searchOpen` (ou ler `?q=` da URL).
- Em `BookListView`, mostrar o botão "Buscar nos textos da Bíblia" ao lado/abaixo do `Input` existente; passar o que foi digitado como `initialQuery`.
- Renderizar `<BibleSearchView>` quando ativo, em vez da grade de livros.

**Versões e CDN**
- NVI → `pt_nvi.json`, ACF → `pt_acf.json`, AA → `pt_aa.json`.
- Mapear `abbrev` da API (`"gn"`) — `thiagobodruk` usa o mesmo formato em minúsculas.

**Performance**
- Carrega só a versão ativa (não pré-carrega as 3).
- Indexa lazy: na primeira busca, monta um array linear `{abbrev, book, c, v, text}` (~31k entradas) — varredura simples ainda fica abaixo de 50 ms em desktop e ~150 ms em mobile.
- Para buscas vazias (`q.length < 2`), não roda.

### Fora do escopo (próximos passos possíveis)

- Histórico de buscas recentes.
- Filtros por testamento, livro específico, ou intervalo de capítulos.
- Operadores avançados (AND/OR/aspas).

### Validação

- Buscar "amor" carrega o JSON, mostra ~500+ resultados agrupados, click leva ao versículo.
- Trocar versão recarrega o índice (com cache na 2ª vez).
- Buscar "no princípio" com aspas/sem aspas: o resultado contém a expressão completa.
- Sem internet ou CDN fora do ar: mostra erro com botão "Tentar novamente".
