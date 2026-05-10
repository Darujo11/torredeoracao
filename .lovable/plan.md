## Objetivo

Substituir o pool estático de versículos do `VerseRotator` por busca na API `https://biblia.autozapx.com/api`, mantendo a rotação determinística de 15 min, com cache agressivo no `localStorage` e fallback para o `verses-pool.json` quando a API falhar ou estourar rate limit.

## Comportamento

- A cada slot de 15 min, todos os usuários veem o **mesmo** versículo (mantém o design atual sincronizado).
- A escolha do versículo do slot continua determinística: índice = `slot % POOL.length` aplicado sobre `verses-pool.json` (que já tem `ref` + `abbrev`+`chapter`+`verse` implícitos no `key`). Isso garante:
  - Sem chamada por slot por aba — **1 fetch por slot por versão por navegador** (cacheado).
  - Mudança de versão (NVI/ACF/ARA) também cacheada.
- Card mostra o texto vindo da API; se a API falhar, mostra o texto local do `verses-pool.json` da mesma entrada (transparente para o usuário).

## Mapeamento de versão

App → API: `nvi → nvi`, `acf → acf`, `aa → aa` (a API já expõe "aa"). Sem mudança no seletor de versões.

## Arquitetura

Novo módulo `src/lib/bible/api.ts`:
- `BIBLE_API_BASE = "https://biblia.autozapx.com/api"`.
- `fetchVerse(version, abbrev, chapter, number)` → `{ text }` ou lança erro.
- Timeout de 4s via `AbortController`; `try/catch`.

Novo módulo `src/lib/bible/verse-cache.ts`:
- Chave: `bible:v1:${version}:${abbrev}:${chapter}:${number}`.
- Valor: `{ text, fetchedAt }` em `localStorage`.
- TTL longo (texto bíblico não muda): 30 dias.
- Single-flight em memória (Map de Promises) para evitar duas abas/dois componentes dispararem o mesmo fetch simultâneo.

Atualização em `src/lib/bible/use-current-verse.ts`:
- Continua selecionando a entrada determinística do pool por slot.
- Para cada `(slot, version)` resolve `text` via cache → API → fallback `verse[version]` do JSON local.
- Retorna `{ verse, text, source: "api" | "cache" | "local", slot, nextChangeAt, poolSize, loading }`.

Atualização em `src/components/VerseRotator.tsx`:
- Consome `text` direto do hook (sem o `useMemo` de seleção atual).
- Skeleton sutil enquanto `loading && !text`.
- Mantém ações copiar/compartilhar usando o `text` resolvido.

## Parsing do `verses-pool.json`

Cada entrada tem `key` no formato esperado tipo `"sl-23-1"` (livro-cap-versículo) ou similar; verificar e adicionar parser tolerante. Se o formato atual não tiver `abbrev/chapter/number`, será usado o `ref` (ex.: "Salmos 23:1") e um pequeno mapa nome→abbrev para a API. Decisão final do parser fica no momento da implementação após inspecionar 2-3 entradas do JSON.

## Pontos técnicos

- Sem secrets, sem backend novo. Apenas fetch do client.
- Headers: nenhum (a API aceita CORS e funciona sem auth).
- Rate limit: na prática, com cache de 30 dias + 1 fetch por slot por versão, um navegador faz ~3 fetches/hora no pior caso (uma vez por versão por slot). Bem abaixo dos 20/h.
- Erros silenciosos no console (`console.warn`), nunca quebram o card.

## Arquivos

- Novo: `src/lib/bible/api.ts`
- Novo: `src/lib/bible/verse-cache.ts`
- Editar: `src/lib/bible/use-current-verse.ts`
- Editar: `src/components/VerseRotator.tsx`
- Inalterado: `src/lib/bible/verses-pool.json` (continua como fonte da seleção determinística e do fallback).

## Verificação

- `/torre`: card "Palavra agora" carrega texto (vindo da API na 1ª vez, do cache depois).
- Trocar versão NVI↔ACF↔ARA: 1ª troca busca, 2ª é instantânea.
- Simular offline (DevTools): card continua mostrando o texto do JSON local sem erro visível.
- Console: sem erros vermelhos; eventual `warn` de fallback é aceitável.