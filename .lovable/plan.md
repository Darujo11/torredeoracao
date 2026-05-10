## Objetivo

Permitir destacar trechos selecionados do texto bíblico em **4 cores**, anexar uma **nota opcional** a cada destaque, persistir no Supabase com RLS, e listar as notas no perfil.

## Banco (migration nova)

Tabela `bible_highlights`:

```
id           uuid pk default gen_random_uuid()
user_id      uuid not null references auth.users(id) on delete cascade
version      text not null check (version in ('nvi','acf','aa'))
abbrev       text not null
book_name    text not null            -- snapshot p/ exibir sem fetch
chapter      int  not null
verse_number int  not null
start_offset int  not null            -- char offset dentro do texto do versículo
end_offset   int  not null check (end_offset > start_offset)
selected_text text not null           -- snapshot do trecho destacado
color        text not null check (color in ('gold','blue','green','rose'))
note         text                     -- nota opcional, max ~2000 chars (validação no client)
created_at   timestamptz not null default now()
updated_at   timestamptz not null default now()

index on (user_id, abbrev, chapter, verse_number)
index on (user_id, created_at desc)
```

RLS habilitado, 4 policies (select/insert/update/delete) restritas a `auth.uid() = user_id`.

Trigger simples `set_updated_at` para manter `updated_at`.

## UX no leitor (`/biblia` capítulo)

**Criar destaque:**
1. Usuário seleciona texto dentro de um `<li>` de versículo.
2. Aparece uma **toolbar flutuante** ancorada à seleção com:
   - 4 botões de cor (dourado/azul/verde/rosa)
   - Botão "Adicionar nota" (abre popover com `<Textarea>` + Salvar/Cancelar)
   - Validação: trecho mínimo 2 chars, máximo = tamanho do versículo.
3. Clicar numa cor cria o destaque imediatamente (otimista, depois persiste).

**Renderizar destaques existentes:**
- Para cada versículo, sobrepor `<mark>` nos ranges `[start_offset, end_offset]` usando uma função `applyHighlights(text, highlights)` que produz array de spans alternando texto puro e `<mark className="bg-hl-gold/40">` (Tailwind tokens — ver design system abaixo).
- Destaques sobrepostos: a versão MVP **não fundirá** ranges. Se houver overlap, o último criado vence visualmente (renderiza por ordem de criação e o `<mark>` mais recente ganha pelo `z-index`/cor mais saturada). Documentado como limitação inicial.

**Editar/remover destaque existente:**
- Click num `<mark>` (com `cursor-pointer`) abre **popover de detalhe**:
  - Texto destacado (read-only)
  - Trocar cor (4 botões)
  - Editar nota (textarea)
  - Botão remover (lixeira)
- Não bloqueia seleção nova fora do `<mark>`.

**Quando não há seleção:** nada aparece. Toolbar some ao clicar fora.

## Design system

Adicionar tokens em `src/index.css`:
```
--hl-gold:  43 80% 55%;
--hl-blue:  218 75% 60%;
--hl-green: 145 55% 50%;
--hl-rose:  340 70% 65%;
```

Em `tailwind.config.ts`:
```
colors: {
  hl: {
    gold:  'hsl(var(--hl-gold))',
    blue:  'hsl(var(--hl-blue))',
    green: 'hsl(var(--hl-green))',
    rose:  'hsl(var(--hl-rose))',
  }
}
```

Uso: `bg-hl-gold/30 text-foreground` etc. Notas com indicador `📝` pequeno no canto do `<mark>` (apenas se `note` existir).

## Arquitetura frontend

**Novos arquivos:**
- `src/lib/bible/use-highlights.ts` — hook estilo `useFavorites`:
  - Carrega 1x todos os highlights do user (cache em memória + Map por chave `${abbrev}:${chapter}`).
  - `getForVerse(version, abbrev, chapter, verseNumber): Highlight[]`
  - `create({ ...payload })`, `update(id, partial)`, `remove(id)` — todos otimistas.
- `src/components/bible/HighlightedVerse.tsx` — recebe `text`, `highlights[]` e renderiza spans/marks. Lida com overlap.
- `src/components/bible/HighlightToolbar.tsx` — toolbar flutuante (position fixed via `getBoundingClientRect` da seleção). 4 cores + botão "Nota".
- `src/components/bible/HighlightPopover.tsx` — popover de edição (Radix Popover já disponível em `ui/popover.tsx`).
- `src/components/bible/NoteEditor.tsx` — `<Textarea>` controlado com contador (max 2000 chars, zod validation).

**Editar:**
- `src/pages/Biblia.tsx` — no `ChapterReaderView`:
  - Trocar render simples do versículo por `<HighlightedVerse>`.
  - Adicionar listener global `onMouseUp`/`onTouchEnd` para detectar seleção dentro do `<article className="prose-bible">` e abrir `<HighlightToolbar>`.
  - `useHighlights()` para passar a lista filtrada por capítulo.
- `src/components/bible/FavoritesSection.tsx` — adicionar 3ª aba **Notas**:
  - Lista de highlights **com nota** (somente os que têm `note` preenchida), ordem desc.
  - Card mostra: cor, ref (`Salmos 23:1 · NVI`), trecho destacado em itálico, nota completa (`whitespace-pre-wrap`, `line-clamp-3` com expand), botões "Abrir" (deep-link `?livro=&cap=#v`) e "Remover".
- `src/lib/bible/use-favorites.ts` — sem mudança.

## Cálculo de offset (técnica)

- `text` original do versículo vem da API.
- `window.getSelection()` retorna nodes do DOM. Como cada versículo é renderizado como string única dentro do span, normalizamos:
  - Se a seleção atravessar mais de um versículo: ignorar (toolbar não abre, ou abre só p/ o primeiro). MVP: só permitir seleção em um único versículo.
  - Calcular `start_offset` e `end_offset` somando lengths dos textNodes anteriores ao anchor/focus dentro do `<li>`, descontando os `<mark>` de outros highlights (que ainda assim contêm o mesmo `textContent`). Algoritmo: usar `range.toString()` + `verseText.indexOf(selectedText, ...)`. Para casos de texto repetido, calcular pelo índice acumulado dos textNodes.
- Persistimos também `selected_text` snapshot para fallback de exibição se o offset ficar inconsistente.

## Validação (zod)

```ts
const highlightSchema = z.object({
  color: z.enum(['gold','blue','green','rose']),
  note: z.string().trim().max(2000).optional().or(z.literal('')),
  start_offset: z.number().int().nonnegative(),
  end_offset: z.number().int().positive(),
}).refine(d => d.end_offset > d.start_offset, { message: 'Range inválido' });
```

Aplicada antes de `insert`/`update`. Server confia no RLS + check constraints.

## Mobile

- iOS/Android: usar `selectionchange` + delay para esperar o popup nativo de seleção. Em mobile, posicionar toolbar **acima** da seleção; se sobrepor o teclado, anexar acima do viewport.
- Botões com 40px mínimo (acessível).

## Arquivos finais

**Novos:**
- `supabase/_pending_apply/2026_05_10_bible_highlights.sql` (schema + RLS + trigger updated_at)
- `src/lib/bible/use-highlights.ts`
- `src/components/bible/HighlightedVerse.tsx`
- `src/components/bible/HighlightToolbar.tsx`
- `src/components/bible/HighlightPopover.tsx`

**Editar:**
- `src/index.css` (tokens de cor)
- `tailwind.config.ts` (paleta `hl.*`)
- `src/pages/Biblia.tsx` (integração no leitor)
- `src/components/bible/FavoritesSection.tsx` (aba Notas)

## Verificação

- Seleciono "O Senhor é o meu pastor" em Sl 23:1 → toolbar com 4 cores aparece.
- Clico em dourado → trecho fica destacado; recarrego a página → ainda lá.
- Clico no destaque → popover abre, adiciono uma nota → salva; aparece ícone 📝 no destaque.
- `/perfil` → aba Notas → vejo a nota com link "Abrir" que leva ao versículo.
- Logout/login com outra conta → não vejo destaques alheios (RLS).
- Seleção que cruza 2 versículos → toolbar não abre (silenciosamente).
- Reduzir motion: nenhuma animação extra é adicionada (toolbar usa fade leve respeitando `motion-reduce`).
