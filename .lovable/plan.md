
# Plano — Versículo do dia + Página de Bíblia (abibliadigital)

Integração da API pública do `abibliadigital` para:
1. Card "Versículo do dia" na **Torre** e **Dashboard** (lista curada de versículos de intercessão).
2. Página dedicada `/biblia` para leitura livre (livro → capítulo → versículos).
3. Seletor de tradução (padrão **NVI**, com **ACF**, **ARA/RA**, **NVI**, **AA** disponíveis).

---

## Decisão técnica importante: como lidar com o token

A API exige `Authorization: Bearer <token>` em quase todos os endpoints. Como o **Lovable Cloud está desativado** neste projeto (não temos edge functions), há duas opções práticas:

- **(A) Token público no frontend** — o token gratuito é cadastrado em `abibliadigital.com.br`. Como ele é gratuito, descartável e tem rate limit modesto, pode viver em `import.meta.env.VITE_BIBLIA_TOKEN` e ser commitado no `.env`. Risco: token visível no bundle (qualquer um pode usar a sua cota).
- **(B) Pré-renderizar versículos curados** — buscar uma vez (script local) o texto dos ~60 versículos da lista curada em NVI/ACF/ARA e salvar em `src/lib/bible/curated-verses.json`. Para a leitura livre da página `/biblia`, aí sim usar token público (A) só nessa rota.

**Proposta:** **híbrida (B + A)**. O "Versículo do dia" (que é o principal) **não depende de rede** — vem do JSON bundleado, então funciona offline e nunca quebra. A página `/biblia` (uso ocasional) faz fetch direto com o token público.

Antes de codar, você precisa criar a conta e gerar o token em https://www.abibliadigital.com.br/. Vou pedir via formulário seguro de secret na hora de implementar.

---

## 1. Lista curada (`src/lib/bible/curated-verses.ts`)

Array de ~60 referências de intercessão/vigília, cada item com `{ book, chapter, number }`. Exemplos:

- Salmo 91:1-2, Isaías 41:10, Isaías 62:6, Filipenses 4:6-7, 1 Tessalonicenses 5:17,
  Mateus 7:7, Tiago 5:16, Mateus 18:19-20, Efésios 6:18, Hebreus 4:16,
  Colossenses 4:2, Romanos 8:26-28, 2 Crônicas 7:14, Salmo 5:3, Salmo 27:1,
  Salmo 46:10, Provérbios 3:5-6, Lamentações 3:22-23, Jeremias 33:3, Mateus 6:33...

Seleção determinística pelo dia do ano (mesma técnica de `devotionals.ts`, linha 213-217 → reutilizar `todayKey`).

## 2. Conteúdo dos versículos (`src/lib/bible/verses.json`)

Estrutura:
```json
{
  "is/41/10": {
    "nvi": { "ref": "Isaías 41:10", "text": "Não tema..." },
    "acf": { "ref": "Isaías 41:10", "text": "..." },
    "ara": { "ref": "Isaías 41:10", "text": "..." }
  }
}
```

Geração: script `scripts/fetch-curated-verses.ts` que lê a lista curada, faz fetch para cada `{version}/{book}/{chapter}/{number}` e salva o JSON. Roda **uma vez localmente** (não em runtime); o resultado é commitado.

## 3. Componente `VerseOfDay.tsx`

- `Card` com:
  - Eyebrow "Versículo do dia" + data por extenso (`pt-BR`).
  - Texto em destaque (fonte serif, mesma estética do `DailyDevotional`).
  - Referência abaixo, em dourado.
  - Seletor de tradução (`Tabs` ou `Select` pequeno) — NVI / ACF / ARA. Persiste em `localStorage` (`bible:version`).
  - Botões: **Copiar**, **Compartilhar** (Web Share API com fallback para copiar), **Abrir no contexto** → leva para `/biblia?ref=is/41/10`.
- Sem chamadas de rede para esse card.

Inserção:
- **Torre.tsx** — acima do `OrphanSlotCallout`, abaixo do `PrayingNowMural`.
- **Dashboard.tsx** — em uma das colunas iniciais.

## 4. Página `/biblia` (`src/pages/Biblia.tsx`)

UI de leitura livre, layout em duas colunas (mobile = stacked):

- **Sidebar / topo:** seletor de tradução, busca de livro (`Input` com filtro), lista de livros agrupados (Antigo/Novo Testamento) — `GET /books` (cacheado em React Query).
- **Centro:** ao escolher um livro, mostra grade de capítulos (1..N de `book.chapters`). Ao escolher capítulo, lista dos versículos vindos de `GET /verses/{version}/{book}/{chapter}`.
- Suporte a deep link `?ref=is/41/10` que abre direto no versículo, com scroll-into-view e highlight.
- Skeleton loaders enquanto carrega; toast de erro se a API falhar (com botão retry).

## 5. Cliente da API (`src/lib/bible/client.ts`)

```ts
const BASE = "https://www.abibliadigital.com.br/api";
const token = import.meta.env.VITE_BIBLIA_TOKEN;

export async function listBooks() { ... }
export async function getChapter(version: string, abbrev: string, chapter: number) { ... }
```

Headers: `Authorization: Bearer ${token}`. Tratamento padrão de 401/429.

## 6. Estado global da tradução

Hook simples `useBibleVersion()` em `src/lib/bible/use-version.ts` que lê/escreve `localStorage` e expõe `{ version, setVersion }`. Usado por `VerseOfDay` e `Biblia.tsx`.

## 7. Navegação

- `Header.tsx` e `MobileTabBar.tsx` — adicionar item "Bíblia" → `/biblia` (ícone `BookOpen` do lucide).
- `App.tsx` — registrar rota `/biblia` dentro de `<ProtectedRoute>` (mesma proteção do resto).

---

## Arquivos

**Novos**
- `src/lib/bible/curated-verses.ts` — lista de 60 referências.
- `src/lib/bible/verses.json` — texto pré-gerado (NVI/ACF/ARA).
- `src/lib/bible/client.ts` — cliente da API para a página de leitura.
- `src/lib/bible/use-version.ts` — hook de seleção de tradução.
- `src/components/VerseOfDay.tsx` — card do dia.
- `src/pages/Biblia.tsx` — leitor.
- `scripts/fetch-curated-verses.ts` — script local one-shot (não roda em produção).

**Modificados**
- `src/pages/Torre.tsx` — insere `<VerseOfDay />`.
- `src/pages/Dashboard.tsx` — insere `<VerseOfDay variant="compact" />`.
- `src/App.tsx` — rota `/biblia`.
- `src/components/Header.tsx`, `src/components/MobileTabBar.tsx` — link "Bíblia".

**Secrets**
- `VITE_BIBLIA_TOKEN` — solicitado via `add_secret` na hora de implementar (token público gerado em https://www.abibliadigital.com.br/).

Sem dependências novas. Sem migrações. Sem Lovable Cloud.

---

## O que você precisa fazer antes de aprovar

Criar conta gratuita em **https://www.abibliadigital.com.br/** e clicar em "Generate Token" para ter o JWT em mãos. Quando aprovar este plano, vou abrir o formulário de secret para você colar o token com segurança.
