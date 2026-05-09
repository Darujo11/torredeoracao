
# Plano — Versículo rotativo a cada 15 min na Torre

Card "Versículo do dia" no topo de `/torre` que troca o versículo **a cada 15 minutos** (mesmo conteúdo para todos os usuários no mesmo slot — sincronizado).

## Estratégia

**Pool curado + rotação determinística.** Como a API é HTTP e o app HTTPS, não dá para chamar em runtime. Solução:

1. No momento da implementação, eu rodo um script no sandbox que busca **~200 versículos curados** (Salmos, evangelhos, epístolas — versículos de intercessão e contemplação) na API HTTP em **NVI, ACF e AA**, salva como JSON estático em `src/lib/bible/verses-pool.json`.
2. Em runtime, calculamos o "slot atual" = `floor(timestamp / (15 min))` e usamos `slot % pool.length` para escolher o versículo. Mesmo número globalmente → todo mundo vê o mesmo versículo no mesmo quarto de hora.
3. Um `setInterval` (ou timer alinhado ao próximo múltiplo de 15 min) re-renderiza o card quando muda o slot.

Vantagens: zero rede em runtime, funciona offline, sem dependência externa, sem proxy. Limitação aceitável: pool fixo de ~200 (renovável re-rodando o script).

## Componente `VerseRotator.tsx`

Card glass na estética da Torre, contendo:

- Eyebrow "Versículo agora" + relógio mostrando "Próximo às 14:30" (próximo múltiplo de 15 min).
- Texto do versículo em fonte serif, com `key={slot}` + `framer-motion` para crossfade suave.
- Referência em dourado.
- `Tabs` pequenos (NVI / ACF / AA) — escolha persiste em `localStorage("bible:version")`.
- Botões: **Copiar** e **Compartilhar** (Web Share API + fallback toast).
- Sem chamadas de rede.

## Geração do pool (script local, roda 1×)

`scripts/build-verse-pool.ts`:
- Lista curada de ~200 referências (gn 1:1, sl 23:1-6, sl 91:1-2, is 41:10, mt 6:33, jo 3:16, rm 8:28, fp 4:6-7, ef 6:18, hb 4:16, ap 3:20… cobrindo VT/NT, livros poéticos, evangelhos e epístolas).
- Para cada referência × 3 versões (`nvi`, `acf`, `aa`), faz `GET /verses/{version}/{abbrev}/{ch}/{n}` na API HTTP.
- Pequeno delay entre chamadas (50 ms) para não sobrecarregar.
- Salva `src/lib/bible/verses-pool.json` no formato:
  ```json
  [
    { "ref": "Salmos 23:1", "key": "sl/23/1",
      "nvi": "...", "acf": "...", "aa": "..." },
    ...
  ]
  ```

Roda uma vez no sandbox; o JSON entra no bundle. Se quiser ampliar/atualizar o pool depois, basta editar a lista e rodar de novo.

## Hook `useCurrentVerse(version)`

`src/lib/bible/use-current-verse.ts`:
- `slot = Math.floor(Date.now() / (15 * 60 * 1000))`
- `verse = pool[slot % pool.length]`
- Agenda `setTimeout` para o próximo múltiplo de 15 min e atualiza estado.
- Retorna `{ verse, nextChangeAt }`.

## Persistência da escolha de versão

Hook simples `useBibleVersion()` em `src/lib/bible/use-version.ts` lendo/escrevendo `localStorage`. Default `nvi`.

## Inserção na Torre

Em `src/pages/Torre.tsx`, adiciona `<VerseRotator />` logo abaixo do `PrayingNowMural` e acima do `OrphanSlotCallout`. Sem mudanças em outras páginas.

## Arquivos

**Novos**
- `scripts/build-verse-pool.ts` — script one-shot que popula o JSON.
- `src/lib/bible/verses-pool.json` — pool gerado (~200 entradas × 3 versões).
- `src/lib/bible/use-current-verse.ts` — hook do slot de 15 min.
- `src/lib/bible/use-version.ts` — hook da tradução.
- `src/components/VerseRotator.tsx` — card com crossfade e ações.

**Modificados**
- `src/pages/Torre.tsx` — insere o card.

Sem dependências novas (`framer-motion` já está no projeto via shadcn). Sem migrações. Sem secrets. Sem Lovable Cloud.
