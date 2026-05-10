## Seção "Minhas Notas" no painel

Criar uma seção dedicada no Dashboard para visualizar, **pesquisar por trecho** e **filtrar por data** todas as anotações da Bíblia. Hoje as notas só aparecem como uma aba dentro de "Meus favoritos", sem busca nem filtro.

### UX

Card próprio no `Dashboard`, logo acima de `FavoritesSection`, com:

1. **Cabeçalho**: ícone 📝 + "Minhas Notas" + contador (ex.: "12 notas").
2. **Busca** (`Input` com ícone Search): filtra em tempo real por trecho destacado, conteúdo da nota e referência (`"João 3:16"`, `"sl 23"`, `"jo"`).
3. **Filtros de período** (chips): `Tudo` · `Hoje` · `7 dias` · `30 dias` · `Personalizado…` (abre Popover com dois `Calendar` shadcn — de/até).
4. **Filtro de cor** (4 bolinhas clicáveis: dourado, azul, verde, rosa) — opcional, toggle. Quando nenhuma está ativa, mostra todas.
5. **Lista** (mais recente primeiro):
   - Mesma estética dos cards atuais (bolinha de cor + referência + versão + abrir + remover).
   - Trecho destacado em itálico serif + nota completa abaixo.
   - **Data relativa** ("há 2 dias", "ontem", "agora"); tooltip com data completa.
   - Click em "Abrir" leva ao `/biblia?livro=…&cap=…#vN`.
6. **Vazio com filtro**: mensagem amigável ("Nenhuma nota encontrada com esses filtros · Limpar filtros").
7. **Vazio total**: instrução curta ("Selecione um trecho da Bíblia e toque em 📝 Nota").

### Implementação

**Novo componente `src/components/bible/NotesSection.tsx`**
- Lê `useHighlights()` e filtra `h.note?.trim()`.
- Estado local: `query`, `period` (`'all' | 'today' | '7d' | '30d' | 'custom'`), `customRange` (`{from?: Date, to?: Date}`), `colors: Set<HighlightColor>`.
- Aplicar filtros em `useMemo`:
  - Período: comparar `new Date(h.created_at)` contra limites.
  - Cor: `colors.size === 0 || colors.has(h.color)`.
  - Busca: normalizar acentos/caso e checar em `selected_text`, `note`, `book_name`, `${book_name} ${chapter}:${verse_number}`, `${abbrev}${chapter}`.
- Ordenar `created_at desc`.
- Reutiliza o card visual da aba atual de notas (basicamente um extract).

**`src/pages/Dashboard.tsx`**
- Importar `NotesSection` e renderizar acima de `FavoritesSection`.

**`src/components/bible/FavoritesSection.tsx`**
- Remover a aba **"Notas"** (e os imports/variáveis relacionados a `useHighlights`) — fica só Versículos/Capítulos. Evita duplicação.

**Bibliotecas**: usar `shadcn/ui` `Popover` + `Calendar` (modo `range`) para data personalizada, com `pointer-events-auto`. Usar `date-fns` (já no projeto) para `formatDistanceToNow` em pt-BR.

### Validação

- Digitar "amor" filtra notas que contêm "amor" no trecho ou na anotação.
- Chip "7 dias" mostra apenas notas recentes; "Personalizado" abre calendário e respeita o range escolhido.
- Clicar bolinha Azul mostra só destaques azuis; clicar de novo desmarca.
- Botão "Limpar filtros" reseta tudo.
- Aba Notas removida do bloco de favoritos sem quebrar layout.
