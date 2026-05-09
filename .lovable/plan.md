# Plano — Trocar API da Bíblia para HTTPS

Atualizar a URL base usada pelo script de geração do pool de versículos, da antiga HTTP (`http://167.88.42.134:3000/api`) para a nova HTTPS (`https://biblia.autozapx.com/api`).

## Mudança

**`scripts/build-verse-pool.ts`**
- Trocar a constante `API` para `https://biblia.autozapx.com/api`.
- Como agora é HTTPS, opcionalmente reduzir o `sleep` entre chamadas de 800ms para 200ms (mais rápido para popular o pool completo). Mantemos os demais comportamentos: retomar do JSON existente, gravação incremental, busca de NVI/ACF/AA por referência.

## Não muda

- Estratégia continua sendo **pool local estático** (`src/lib/bible/verses-pool.json`) consumido em runtime. Sem chamadas de rede no app.
- Componente `VerseRotator.tsx`, hooks `use-current-verse.ts` e `use-version.ts`, e `Torre.tsx` ficam intocados.
- Lista curada de ~200 referências permanece a mesma.

## Próximo passo após o patch

Rodar `bun scripts/build-verse-pool.ts` para popular o pool completo usando a nova API HTTPS. O script é resumível, então amplia o JSON existente sem perder o que já foi baixado.

## Arquivos

**Modificados**
- `scripts/build-verse-pool.ts` — atualiza `API` e ajusta o delay.

Sem dependências novas, sem mudanças em runtime, sem migrações.
